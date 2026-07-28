import { getDb } from '../database';

export function getDashboardStats() {
  const db = getDb();

  const pendingGRNs = db.prepare("SELECT COUNT(*) as c FROM grns WHERE status = 'pending_approval'").get() as { c: number };
  const pendingReqs = db.prepare("SELECT COUNT(*) as c FROM requisitions WHERE status = 'pending'").get() as { c: number };
  const lowStock = db.prepare(`
    SELECT COUNT(*) as c FROM items i LEFT JOIN stock_levels sl ON i.id = sl.item_id
    WHERE i.active = 1 AND COALESCE(sl.quantity, 0) <= i.reorder_level
  `).get() as { c: number };
  const stockValue = db.prepare(`
    SELECT COALESCE(SUM(COALESCE(sl.quantity, 0) * i.unit_cost), 0) as total
    FROM items i LEFT JOIN stock_levels sl ON i.id = sl.item_id WHERE i.active = 1
  `).get() as { total: number };
  const pendingSync = db.prepare("SELECT COUNT(*) as c FROM sync_queue WHERE status = 'pending'").get() as { c: number };
  const todayIssues = db.prepare(`
    SELECT COUNT(*) as c FROM stock_issues WHERE issue_date = date('now')
  `).get() as { c: number };
  const monthConsumption = db.prepare(`
    SELECT COALESCE(SUM(jl.debit), 0) as total FROM journal_lines jl
    JOIN journal_entries je ON jl.journal_entry_id = je.id
    WHERE jl.debit > 0 AND jl.cost_centre_id IS NOT NULL
      AND strftime('%Y-%m', je.entry_date) = strftime('%Y-%m', 'now')
  `).get() as { total: number };

  return {
    pendingGRNs: pendingGRNs.c,
    pendingRequisitions: pendingReqs.c,
    lowStockItems: lowStock.c,
    totalStockValue: stockValue.total,
    pendingSync: pendingSync.c,
    todayIssues: todayIssues.c,
    monthConsumption: monthConsumption.total,
  };
}

export function getGRNRegister(from?: string, to?: string) {
  const db = getDb();
  let sql = `
    SELECT g.grn_number, g.delivery_date, s.name as supplier_name, g.invoice_number,
           g.status, g.subtotal, g.total_amount, u.full_name as created_by_name,
           a.full_name as approved_by_name
    FROM grns g
    JOIN suppliers s ON g.supplier_id = s.id
    LEFT JOIN users u ON g.created_by = u.id
    LEFT JOIN users a ON g.approved_by = a.id
    WHERE 1=1
  `;
  const params: string[] = [];
  if (from) { sql += ' AND g.delivery_date >= ?'; params.push(from); }
  if (to) { sql += ' AND g.delivery_date <= ?'; params.push(to); }
  sql += ' ORDER BY g.delivery_date DESC';
  return db.prepare(sql).all(...params);
}

export function getRequisitionSummary(from?: string, to?: string) {
  const db = getDb();
  let sql = `
    SELECT r.req_number, r.request_date, cc.name as cost_centre, r.status,
           COUNT(ri.id) as item_count,
           SUM(ri.issued_quantity * ri.unit_cost) as total_issued_value
    FROM requisitions r
    JOIN cost_centres cc ON r.cost_centre_id = cc.id
    LEFT JOIN requisition_items ri ON r.id = ri.requisition_id
    WHERE 1=1
  `;
  const params: string[] = [];
  if (from) { sql += ' AND r.request_date >= ?'; params.push(from); }
  if (to) { sql += ' AND r.request_date <= ?'; params.push(to); }
  sql += ' GROUP BY r.id ORDER BY r.request_date DESC';
  return db.prepare(sql).all(...params);
}

export function getActualVsIssuedVariance(from?: string, to?: string) {
  const db = getDb();
  let sql = `
    SELECT r.req_number, cc.name as cost_centre, i.name as item_name,
           ri.issued_quantity, ri.actual_quantity, ri.returned_quantity,
           CASE WHEN ri.issued_quantity > 0
             THEN ROUND(((ri.issued_quantity - COALESCE(ri.actual_quantity, ri.issued_quantity)) / ri.issued_quantity) * 100, 2)
             ELSE 0 END as variance_pct
    FROM requisition_items ri
    JOIN requisitions r ON ri.requisition_id = r.id
    JOIN cost_centres cc ON r.cost_centre_id = cc.id
    JOIN items i ON ri.item_id = i.id
    WHERE ri.issued_quantity > 0
  `;
  const params: string[] = [];
  if (from) { sql += ' AND r.request_date >= ?'; params.push(from); }
  if (to) { sql += ' AND r.request_date <= ?'; params.push(to); }
  sql += ' ORDER BY variance_pct DESC';
  return db.prepare(sql).all(...params);
}

export function getSupplierPerformance() {
  return getDb().prepare(`
    SELECT s.name, s.code,
           COUNT(g.id) as total_deliveries,
           SUM(CASE WHEN g.status = 'finalized' THEN 1 ELSE 0 END) as completed,
           SUM(g.total_amount) as total_value,
           COUNT(qi.id) as quality_issues
    FROM suppliers s
    LEFT JOIN grns g ON s.id = g.supplier_id
    LEFT JOIN grn_quality_issues qi ON g.id = qi.grn_id
    WHERE s.active = 1
    GROUP BY s.id ORDER BY total_value DESC
  `).all();
}

export function getStockAgingReport() {
  return getDb().prepare(`
    SELECT i.sku, i.name, sb.batch_number, sb.quantity, sb.expiry_date,
           julianday('now') - julianday(sb.received_date) as days_in_stock,
           CASE WHEN sb.expiry_date IS NOT NULL
             THEN julianday(sb.expiry_date) - julianday('now') ELSE NULL END as days_to_expiry
    FROM stock_batches sb
    JOIN items i ON sb.item_id = i.id
    WHERE sb.quantity > 0
    ORDER BY days_in_stock DESC
  `).all();
}

export function getAuditTrail(from?: string, to?: string, limit = 200) {
  const db = getDb();
  let sql = `
    SELECT a.*, u.full_name as user_name FROM audit_log a
    LEFT JOIN users u ON a.user_id = u.id WHERE 1=1
  `;
  const params: unknown[] = [];
  if (from) { sql += ' AND date(a.created_at) >= ?'; params.push(from); }
  if (to) { sql += ' AND date(a.created_at) <= ?'; params.push(to); }
  sql += ' ORDER BY a.created_at DESC LIMIT ?';
  params.push(limit);
  return db.prepare(sql).all(...params);
}

export function getInventoryTurnover(months = 6) {
  return getDb().prepare(`
    SELECT i.category,
           SUM(CASE WHEN sm.movement_type = 'issue' THEN ABS(sm.quantity) * sm.unit_cost ELSE 0 END) as cogs,
           AVG(COALESCE(sl.quantity, 0) * i.unit_cost) as avg_inventory,
           CASE WHEN AVG(COALESCE(sl.quantity, 0) * i.unit_cost) > 0
             THEN SUM(CASE WHEN sm.movement_type = 'issue' THEN ABS(sm.quantity) * sm.unit_cost ELSE 0 END) /
                  AVG(COALESCE(sl.quantity, 0) * i.unit_cost)
             ELSE 0 END as turnover_ratio
    FROM items i
    LEFT JOIN stock_levels sl ON i.id = sl.item_id
    LEFT JOIN stock_movements sm ON i.id = sm.item_id
      AND sm.created_at >= date('now', '-' || ? || ' months')
    WHERE i.active = 1
    GROUP BY i.category ORDER BY turnover_ratio DESC
  `).all(months);
}
