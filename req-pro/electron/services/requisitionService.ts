import { v4 as uuidv4 } from 'uuid';
import { getDb, getNextNumber, logAudit, enqueueSync } from '../database';
import { postJournalEntry } from './accountingService';

export interface RequisitionItemInput {
  item_id: string;
  requested_quantity: number;
  notes?: string;
}

export function getRequisitions(filters?: { status?: string; cost_centre_id?: string }) {
  const db = getDb();
  let sql = `
    SELECT r.*, cc.name as cost_centre_name, cc.code as cost_centre_code,
           u.full_name as requested_by_name
    FROM requisitions r
    JOIN cost_centres cc ON r.cost_centre_id = cc.id
    LEFT JOIN users u ON r.requested_by = u.id
    WHERE 1=1
  `;
  const params: string[] = [];
  if (filters?.status) { sql += ' AND r.status = ?'; params.push(filters.status); }
  if (filters?.cost_centre_id) { sql += ' AND r.cost_centre_id = ?'; params.push(filters.cost_centre_id); }
  sql += ' ORDER BY r.created_at DESC';
  return db.prepare(sql).all(...params);
}

export function getRequisitionById(id: string) {
  const db = getDb();
  const req = db.prepare(`
    SELECT r.*, cc.name as cost_centre_name, cc.code as cost_centre_code, cc.monthly_budget
    FROM requisitions r JOIN cost_centres cc ON r.cost_centre_id = cc.id WHERE r.id = ?
  `).get(id);
  if (!req) return null;

  const items = db.prepare(`
    SELECT ri.*, i.sku, i.name as item_name, i.unit,
           COALESCE(sl.quantity, 0) as available_stock
    FROM requisition_items ri
    JOIN items i ON ri.item_id = i.id
    LEFT JOIN stock_levels sl ON ri.item_id = sl.item_id
    WHERE ri.requisition_id = ?
  `).all(id);

  return { ...req as object, items };
}

export function createRequisition(input: {
  cost_centre_id: string;
  request_date: string;
  required_date?: string;
  purpose?: string;
  notes?: string;
  items: RequisitionItemInput[];
}, userId: string) {
  const db = getDb();
  const id = uuidv4();
  const localId = uuidv4();
  const reqNumber = getNextNumber('REQ', 'requisitions', 'req_number');

  const txn = db.transaction(() => {
    db.prepare(`
      INSERT INTO requisitions (id, req_number, cost_centre_id, request_date, required_date,
        status, purpose, notes, requested_by, local_id)
      VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)
    `).run(id, reqNumber, input.cost_centre_id, input.request_date, input.required_date || null,
      input.purpose || null, input.notes || null, userId, localId);

    const insertItem = db.prepare(`
      INSERT INTO requisition_items (id, requisition_id, item_id, requested_quantity, notes)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const item of input.items) {
      const itemData = db.prepare('SELECT unit_cost FROM items WHERE id = ?').get(item.item_id) as { unit_cost: number };
      insertItem.run(uuidv4(), id, item.item_id, item.requested_quantity, item.notes || null);
    }
  });

  txn();
  logAudit(userId, 'CREATE', 'requisition', id);
  enqueueSync('requisition', id, 'create', { id, req_number: reqNumber });
  return getRequisitionById(id);
}

export function approveRequisition(id: string, userId: string, approvedQuantities?: Record<string, number>) {
  const db = getDb();
  const req = getRequisitionById(id) as { items: Array<{ id: string; item_id: string; requested_quantity: number; available_stock: number }> } | null;
  if (!req) throw new Error('Requisition not found');

  const txn = db.transaction(() => {
    db.prepare(`
      UPDATE requisitions SET status = 'approved', approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ? AND status = 'pending'
    `).run(userId, id);

    for (const item of req.items) {
      const approvedQty = approvedQuantities?.[item.id] ?? Math.min(item.requested_quantity, item.available_stock);
      const unitCost = db.prepare('SELECT unit_cost FROM items WHERE id = ?').get(item.item_id) as { unit_cost: number };
      db.prepare(`
        UPDATE requisition_items SET approved_quantity = ?, unit_cost = ? WHERE id = ?
      `).run(approvedQty, unitCost.unit_cost, item.id);
    }
  });

  txn();
  logAudit(userId, 'APPROVE', 'requisition', id);
  return getRequisitionById(id);
}

export function rejectRequisition(id: string, userId: string, reason: string) {
  getDb().prepare(`
    UPDATE requisitions SET status = 'rejected', rejection_reason = ?, updated_at = datetime('now')
    WHERE id = ? AND status = 'pending'
  `).run(reason, id);
  logAudit(userId, 'REJECT', 'requisition', id);
  return getRequisitionById(id);
}

export function issueStock(requisitionId: string, items: Array<{ requisition_item_id: string; quantity: number }>, userId: string) {
  const db = getDb();
  const req = getRequisitionById(requisitionId) as {
    cost_centre_id: string;
    req_number: string;
    items: Array<{ id: string; item_id: string; approved_quantity: number; issued_quantity: number; unit_cost: number; item_name: string }>;
  } | null;
  if (!req) throw new Error('Requisition not found');

  const issueId = uuidv4();
  const localId = uuidv4();
  const issueNumber = getNextNumber('ISS', 'stock_issues', 'issue_number');
  let totalCost = 0;

  const txn = db.transaction(() => {
    db.prepare(`
      INSERT INTO stock_issues (id, issue_number, requisition_id, cost_centre_id, issue_date, issued_by, local_id)
      VALUES (?, ?, ?, ?, date('now'), ?, ?)
    `).run(issueId, issueNumber, requisitionId, req.cost_centre_id, userId, localId);

    for (const issueItem of items) {
      const reqItem = req.items.find(i => i.id === issueItem.requisition_item_id);
      if (!reqItem) continue;

      const qty = issueItem.quantity;
      const stock = db.prepare('SELECT quantity FROM stock_levels WHERE item_id = ?').get(reqItem.item_id) as { quantity: number } | undefined;
      if (!stock || stock.quantity < qty) throw new Error(`Insufficient stock for ${reqItem.item_name}`);

      const newQty = stock.quantity - qty;
      db.prepare('UPDATE stock_levels SET quantity = ?, last_updated = datetime(\'now\') WHERE item_id = ?').run(newQty, reqItem.item_id);

      db.prepare(`
        INSERT INTO stock_issue_items (id, issue_id, item_id, quantity, unit_cost)
        VALUES (?, ?, ?, ?, ?)
      `).run(uuidv4(), issueId, reqItem.item_id, qty, reqItem.unit_cost);

      const newIssued = reqItem.issued_quantity + qty;
      db.prepare('UPDATE requisition_items SET issued_quantity = ? WHERE id = ?').run(newIssued, reqItem.id);

      db.prepare(`
        INSERT INTO stock_movements (id, item_id, movement_type, reference_type, reference_id, quantity, unit_cost, balance_after, cost_centre_id, created_by)
        VALUES (?, ?, 'issue', 'stock_issue', ?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), reqItem.item_id, issueId, -qty, reqItem.unit_cost, newQty, req.cost_centre_id, userId);

      totalCost += qty * reqItem.unit_cost;
    }

    const allIssued = req.items.every(i => {
      const issueQty = items.find(x => x.requisition_item_id === i.id)?.quantity || 0;
      return (i.issued_quantity + issueQty) >= (i.approved_quantity || 0);
    });

    db.prepare(`
      UPDATE requisitions SET status = ?, updated_at = datetime('now') WHERE id = ?
    `).run(allIssued ? 'issued' : 'partially_issued', requisitionId);

    const cc = db.prepare('SELECT code, name FROM cost_centres WHERE id = ?').get(req.cost_centre_id) as { code: string; name: string };

    postJournalEntry({
      entry_date: new Date().toISOString().split('T')[0],
      description: `Stock Issue to ${cc.name} - ${req.req_number}`,
      reference_type: 'stock_issue',
      reference_id: issueId,
      lines: [
        { account_code: cc.code, account_name: `${cc.name} Cost Centre`, debit: totalCost, credit: 0, cost_centre_id: req.cost_centre_id },
        { account_code: '1300', account_name: 'Inventory - Store', debit: 0, credit: totalCost },
      ],
    }, userId);
  });

  txn();
  logAudit(userId, 'ISSUE', 'stock_issue', issueId);
  enqueueSync('stock_issue', issueId, 'create', { id: issueId, issue_number: issueNumber });
  return { issue_id: issueId, issue_number: issueNumber, total_cost: totalCost };
}

export function recordActualConsumption(requisitionItemId: string, actualQuantity: number, userId: string) {
  getDb().prepare(`
    UPDATE requisition_items SET actual_quantity = ? WHERE id = ?
  `).run(actualQuantity, requisitionItemId);
  logAudit(userId, 'UPDATE', 'requisition_item', requisitionItemId, null, { actual_quantity: actualQuantity });
}

export function returnToStore(requisitionItemId: string, quantity: number, userId: string) {
  const db = getDb();
  const item = db.prepare(`
    SELECT ri.*, r.cost_centre_id FROM requisition_items ri
    JOIN requisitions r ON ri.requisition_id = r.id WHERE ri.id = ?
  `).get(requisitionItemId) as { item_id: string; cost_centre_id: string; unit_cost: number; returned_quantity: number } | undefined;
  if (!item) throw new Error('Item not found');

  const txn = db.transaction(() => {
    db.prepare('UPDATE requisition_items SET returned_quantity = returned_quantity + ? WHERE id = ?').run(quantity, requisitionItemId);

    const stock = db.prepare('SELECT quantity FROM stock_levels WHERE item_id = ?').get(item.item_id) as { quantity: number };
    const newQty = stock.quantity + quantity;
    db.prepare('UPDATE stock_levels SET quantity = ?, last_updated = datetime(\'now\') WHERE item_id = ?').run(newQty, item.item_id);

    db.prepare(`
      INSERT INTO stock_movements (id, item_id, movement_type, reference_type, reference_id, quantity, unit_cost, balance_after, cost_centre_id, created_by)
      VALUES (?, ?, 'return', 'requisition_item', ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), item.item_id, requisitionItemId, quantity, item.unit_cost, newQty, item.cost_centre_id, userId);
  });

  txn();
  logAudit(userId, 'RETURN', 'requisition_item', requisitionItemId);
}

export function getCostCentres() {
  return getDb().prepare('SELECT * FROM cost_centres WHERE active = 1 ORDER BY name').all();
}
