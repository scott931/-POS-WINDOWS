import { v4 as uuidv4 } from 'uuid';
import { getDb, getNextNumber, logAudit } from '../database';

export function getItems(filters?: { category?: string; low_stock?: boolean }) {
  const db = getDb();
  let sql = `
    SELECT i.*, COALESCE(sl.quantity, 0) as stock_quantity,
           CASE WHEN COALESCE(sl.quantity, 0) <= i.reorder_level THEN 1 ELSE 0 END as is_low_stock
    FROM items i LEFT JOIN stock_levels sl ON i.id = sl.item_id WHERE i.active = 1
  `;
  const params: unknown[] = [];
  if (filters?.category) { sql += ' AND i.category = ?'; params.push(filters.category); }
  if (filters?.low_stock) { sql += ' AND COALESCE(sl.quantity, 0) <= i.reorder_level'; }
  sql += ' ORDER BY i.name';
  return db.prepare(sql).all(...params);
}

export function getItemById(id: string) {
  return getDb().prepare(`
    SELECT i.*, COALESCE(sl.quantity, 0) as stock_quantity FROM items i
    LEFT JOIN stock_levels sl ON i.id = sl.item_id WHERE i.id = ?
  `).get(id);
}

export function getStockValuation() {
  return getDb().prepare(`
    SELECT i.sku, i.name, i.category, i.unit, COALESCE(sl.quantity, 0) as quantity,
           i.unit_cost, COALESCE(sl.quantity, 0) * i.unit_cost as total_value
    FROM items i LEFT JOIN stock_levels sl ON i.id = sl.item_id
    WHERE i.active = 1 AND COALESCE(sl.quantity, 0) > 0
    ORDER BY total_value DESC
  `).all();
}

export function getStockMovements(itemId?: string, limit = 100) {
  const db = getDb();
  if (itemId) {
    return db.prepare(`
      SELECT sm.*, i.name as item_name, cc.name as cost_centre_name, u.full_name as created_by_name
      FROM stock_movements sm
      JOIN items i ON sm.item_id = i.id
      LEFT JOIN cost_centres cc ON sm.cost_centre_id = cc.id
      LEFT JOIN users u ON sm.created_by = u.id
      WHERE sm.item_id = ? ORDER BY sm.created_at DESC LIMIT ?
    `).all(itemId, limit);
  }
  return db.prepare(`
    SELECT sm.*, i.name as item_name, cc.name as cost_centre_name
    FROM stock_movements sm JOIN items i ON sm.item_id = i.id
    LEFT JOIN cost_centres cc ON sm.cost_centre_id = cc.id
    ORDER BY sm.created_at DESC LIMIT ?
  `).all(limit);
}

export function createStockAdjustment(data: {
  item_id: string;
  adjustment_type: string;
  quantity: number;
  reason: string;
}, userId: string) {
  const id = uuidv4();
  const adjNumber = getNextNumber('ADJ', 'stock_adjustments', 'adjustment_number');
  getDb().prepare(`
    INSERT INTO stock_adjustments (id, adjustment_number, item_id, adjustment_type, quantity, reason, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, adjNumber, data.item_id, data.adjustment_type, data.quantity, data.reason, userId);
  logAudit(userId, 'CREATE', 'stock_adjustment', id);
  return getDb().prepare('SELECT * FROM stock_adjustments WHERE id = ?').get(id);
}

export function approveStockAdjustment(id: string, userId: string) {
  const db = getDb();
  const adj = db.prepare('SELECT * FROM stock_adjustments WHERE id = ? AND status = \'pending\'').get(id) as {
    item_id: string; quantity: number; adjustment_type: string;
  } | undefined;
  if (!adj) throw new Error('Adjustment not found or already processed');

  const txn = db.transaction(() => {
    db.prepare(`UPDATE stock_adjustments SET status = 'approved', approved_by = ? WHERE id = ?`).run(userId, id);

    const stock = db.prepare('SELECT quantity FROM stock_levels WHERE item_id = ?').get(adj.item_id) as { quantity: number } | undefined;
    const newQty = (stock?.quantity || 0) + adj.quantity;
    db.prepare(`
      INSERT INTO stock_levels (item_id, quantity, last_updated) VALUES (?, ?, datetime('now'))
      ON CONFLICT(item_id) DO UPDATE SET quantity = ?, last_updated = datetime('now')
    `).run(adj.item_id, newQty, newQty);

    const unitCost = db.prepare('SELECT unit_cost FROM items WHERE id = ?').get(adj.item_id) as { unit_cost: number };
    db.prepare(`
      INSERT INTO stock_movements (id, item_id, movement_type, reference_type, reference_id, quantity, unit_cost, balance_after, created_by)
      VALUES (?, ?, 'adjustment', 'stock_adjustment', ?, ?, ?, ?, ?)
    `).run(uuidv4(), adj.item_id, id, adj.quantity, unitCost.unit_cost, newQty, userId);
  });

  txn();
  logAudit(userId, 'APPROVE', 'stock_adjustment', id);
}

export function getLowStockItems() {
  return getDb().prepare(`
    SELECT i.*, COALESCE(sl.quantity, 0) as stock_quantity
    FROM items i LEFT JOIN stock_levels sl ON i.id = sl.item_id
    WHERE i.active = 1 AND COALESCE(sl.quantity, 0) <= i.reorder_level
    ORDER BY COALESCE(sl.quantity, 0) ASC
  `).all();
}

export function getAgingStock() {
  return getDb().prepare(`
    SELECT sb.*, i.sku, i.name as item_name, i.unit,
           julianday('now') - julianday(sb.received_date) as days_in_stock,
           CASE WHEN sb.expiry_date IS NOT NULL THEN julianday(sb.expiry_date) - julianday('now') ELSE NULL END as days_to_expiry
    FROM stock_batches sb JOIN items i ON sb.item_id = i.id
    WHERE sb.quantity > 0 ORDER BY days_in_stock DESC
  `).all();
}

export function getCategories() {
  return getDb().prepare('SELECT DISTINCT category FROM items WHERE active = 1 ORDER BY category').all() as { category: string }[];
}

export function createItem(data: {
  sku: string; name: string; category: string; unit: string;
  reorder_level: number; unit_cost: number; expiry_tracking?: boolean;
}, userId: string) {
  const id = uuidv4();
  const db = getDb();
  db.prepare(`
    INSERT INTO items (id, sku, name, category, unit, reorder_level, unit_cost, expiry_tracking)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, data.sku, data.name, data.category, data.unit, data.reorder_level, data.unit_cost, data.expiry_tracking ? 1 : 0);
  db.prepare('INSERT INTO stock_levels (item_id, quantity) VALUES (?, 0)').run(id);
  logAudit(userId, 'CREATE', 'item', id);
  return getItemById(id);
}
