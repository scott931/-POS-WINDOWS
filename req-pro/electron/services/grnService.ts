import { v4 as uuidv4 } from 'uuid';
import { getDb, getNextNumber, logAudit, enqueueSync } from '../database';
import { postJournalEntry } from './accountingService';

export interface GRNItemInput {
  item_id: string;
  ordered_quantity?: number;
  received_quantity: number;
  accepted_quantity: number;
  rejected_quantity: number;
  unit_price: number;
  batch_number?: string;
  expiry_date?: string;
  notes?: string;
}

export interface GRNInput {
  supplier_id: string;
  po_id?: string;
  delivery_date: string;
  invoice_number?: string;
  transport_cost?: number;
  insurance_cost?: number;
  tax_amount?: number;
  notes?: string;
  items: GRNItemInput[];
}

export function getGRNs(filters?: { status?: string; supplier_id?: string }) {
  const db = getDb();
  let sql = `
    SELECT g.*, s.name as supplier_name, u.full_name as created_by_name
    FROM grns g
    JOIN suppliers s ON g.supplier_id = s.id
    LEFT JOIN users u ON g.created_by = u.id
    WHERE 1=1
  `;
  const params: string[] = [];
  if (filters?.status) { sql += ' AND g.status = ?'; params.push(filters.status); }
  if (filters?.supplier_id) { sql += ' AND g.supplier_id = ?'; params.push(filters.supplier_id); }
  sql += ' ORDER BY g.created_at DESC';
  return db.prepare(sql).all(...params);
}

export function getGRNById(id: string) {
  const db = getDb();
  const grn = db.prepare(`
    SELECT g.*, s.name as supplier_name, s.code as supplier_code
    FROM grns g JOIN suppliers s ON g.supplier_id = s.id WHERE g.id = ?
  `).get(id);
  if (!grn) return null;

  const items = db.prepare(`
    SELECT gi.*, i.sku, i.name as item_name, i.unit
    FROM grn_items gi JOIN items i ON gi.item_id = i.id WHERE gi.grn_id = ?
  `).all(id);

  const qualityIssues = db.prepare(`
    SELECT qi.*, i.name as item_name FROM grn_quality_issues qi
    JOIN items i ON qi.item_id = i.id WHERE qi.grn_id = ?
  `).all(id);

  return { ...grn as object, items, qualityIssues };
}

export function createGRN(input: GRNInput, userId: string) {
  const db = getDb();
  const id = uuidv4();
  const localId = uuidv4();
  const grnNumber = getNextNumber('GRN', 'grns', 'grn_number');

  let subtotal = 0;
  for (const item of input.items) {
    subtotal += item.accepted_quantity * item.unit_price;
  }

  const transport = input.transport_cost || 0;
  const insurance = input.insurance_cost || 0;
  const tax = input.tax_amount || 0;
  const totalAmount = subtotal + transport + insurance + tax;

  const txn = db.transaction(() => {
    db.prepare(`
      INSERT INTO grns (id, grn_number, supplier_id, po_id, delivery_date, invoice_number,
        status, subtotal, transport_cost, insurance_cost, tax_amount, total_amount, notes, created_by, local_id)
      VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, grnNumber, input.supplier_id, input.po_id || null, input.delivery_date,
      input.invoice_number || null, subtotal, transport, insurance, tax, totalAmount,
      input.notes || null, userId, localId);

    const insertItem = db.prepare(`
      INSERT INTO grn_items (id, grn_id, item_id, ordered_quantity, received_quantity,
        accepted_quantity, rejected_quantity, unit_price, landed_cost, batch_number, expiry_date, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const totalAccepted = input.items.reduce((s, i) => s + i.accepted_quantity, 0);

    for (const item of input.items) {
      const landedCostShare = totalAccepted > 0
        ? (transport + insurance) * (item.accepted_quantity / totalAccepted) / item.accepted_quantity
        : 0;
      const landedCost = item.unit_price + landedCostShare;

      insertItem.run(uuidv4(), id, item.item_id, item.ordered_quantity || null,
        item.received_quantity, item.accepted_quantity, item.rejected_quantity,
        item.unit_price, landedCost, item.batch_number || null, item.expiry_date || null, item.notes || null);
    }
  });

  txn();
  logAudit(userId, 'CREATE', 'grn', id, null, { grn_number: grnNumber });
  enqueueSync('grn', id, 'create', { id, grn_number: grnNumber });
  return getGRNById(id);
}

export function submitGRNForApproval(id: string, userId: string) {
  getDb().prepare(`UPDATE grns SET status = 'pending_approval', updated_at = datetime('now') WHERE id = ? AND status = 'draft'`).run(id);
  logAudit(userId, 'SUBMIT', 'grn', id);
  return getGRNById(id);
}

export function approveGRN(id: string, userId: string) {
  getDb().prepare(`
    UPDATE grns SET status = 'approved', approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ? AND status = 'pending_approval'
  `).run(userId, id);
  logAudit(userId, 'APPROVE', 'grn', id);
  return getGRNById(id);
}

export function rejectGRN(id: string, userId: string, reason?: string) {
  getDb().prepare(`
    UPDATE grns SET status = 'rejected', notes = COALESCE(notes || ' | ', '') || ?, updated_at = datetime('now')
    WHERE id = ? AND status = 'pending_approval'
  `).run(reason || 'Rejected', id);
  logAudit(userId, 'REJECT', 'grn', id);
  return getGRNById(id);
}

export function finalizeGRN(id: string, userId: string) {
  const db = getDb();
  const grnData = getGRNById(id) as {
    status: string;
    grn_number: string;
    total_amount: number;
    items: Array<{ item_id: string; accepted_quantity: number; landed_cost: number; batch_number?: string; expiry_date?: string }>;
  } | null;
  if (!grnData || grnData.status !== 'approved') throw new Error('GRN must be approved before finalizing');

  const txn = db.transaction(() => {
    db.prepare(`
      UPDATE grns SET status = 'finalized', finalized_by = ?, finalized_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).run(userId, id);

    for (const item of grnData.items) {
      if (item.accepted_quantity <= 0) continue;

      const batchId = uuidv4();
      db.prepare(`
        INSERT INTO stock_batches (id, item_id, batch_number, quantity, unit_cost, expiry_date, grn_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(batchId, item.item_id, item.batch_number || null, item.accepted_quantity, item.landed_cost, item.expiry_date || null, id);

      const stock = db.prepare('SELECT quantity FROM stock_levels WHERE item_id = ?').get(item.item_id) as { quantity: number } | undefined;
      const newQty = (stock?.quantity || 0) + item.accepted_quantity;

      db.prepare(`
        INSERT INTO stock_levels (item_id, quantity, last_updated) VALUES (?, ?, datetime('now'))
        ON CONFLICT(item_id) DO UPDATE SET quantity = ?, last_updated = datetime('now')
      `).run(item.item_id, newQty, newQty);

      db.prepare(`
        UPDATE items SET unit_cost = (
          SELECT CASE WHEN SUM(quantity) > 0 THEN SUM(quantity * unit_cost) / SUM(quantity) ELSE unit_cost END
          FROM stock_batches WHERE item_id = ?
        ), updated_at = datetime('now') WHERE id = ?
      `).run(item.item_id, item.item_id);

      db.prepare(`
        INSERT INTO stock_movements (id, item_id, movement_type, reference_type, reference_id, quantity, unit_cost, balance_after, created_by)
        VALUES (?, ?, 'receive', 'grn', ?, ?, ?, ?, ?)
      `).run(uuidv4(), item.item_id, id, item.accepted_quantity, item.landed_cost, newQty, userId);
    }

    postJournalEntry({
      entry_date: new Date().toISOString().split('T')[0],
      description: `GRN Stock Receipt - ${grnData.grn_number}`,
      reference_type: 'grn',
      reference_id: id,
      lines: [
        { account_code: '1300', account_name: 'Inventory - Store', debit: grnData.total_amount, credit: 0 },
        { account_code: '2100', account_name: 'Accounts Payable', debit: 0, credit: grnData.total_amount },
      ],
    }, userId);
  });

  txn();
  logAudit(userId, 'FINALIZE', 'grn', id);
  enqueueSync('grn', id, 'update', { id, status: 'finalized' });
  return getGRNById(id);
}

export function addQualityIssue(grnId: string, data: {
  grn_item_id?: string;
  item_id: string;
  quantity: number;
  issue_type: string;
  description?: string;
}, userId: string) {
  const id = uuidv4();
  getDb().prepare(`
    INSERT INTO grn_quality_issues (id, grn_id, grn_item_id, item_id, quantity, issue_type, description, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, grnId, data.grn_item_id || null, data.item_id, data.quantity, data.issue_type, data.description || null, userId);
  logAudit(userId, 'CREATE', 'quality_issue', id);
  return id;
}

export function getSuppliers() {
  return getDb().prepare('SELECT * FROM suppliers WHERE active = 1 ORDER BY name').all();
}

export function createSupplier(data: {
  code: string; name: string; contact_person?: string; email?: string;
  phone?: string; address?: string; tax_pin?: string; payment_terms?: string; credit_limit?: number;
}, userId: string) {
  const id = uuidv4();
  getDb().prepare(`
    INSERT INTO suppliers (id, code, name, contact_person, email, phone, address, tax_pin, payment_terms, credit_limit)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, data.code, data.name, data.contact_person || null, data.email || null,
    data.phone || null, data.address || null, data.tax_pin || null, data.payment_terms || 'Net 30', data.credit_limit || 0);
  logAudit(userId, 'CREATE', 'supplier', id);
  return getDb().prepare('SELECT * FROM suppliers WHERE id = ?').get(id);
}
