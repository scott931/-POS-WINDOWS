import { v4 as uuidv4 } from 'uuid';
import { getDb, getNextNumber, logAudit } from '../database';

export interface JournalLineInput {
  account_code: string;
  account_name: string;
  debit: number;
  credit: number;
  cost_centre_id?: string;
  description?: string;
}

export interface JournalEntryInput {
  entry_date: string;
  description: string;
  reference_type: string;
  reference_id: string;
  lines: JournalLineInput[];
}

export function postJournalEntry(input: JournalEntryInput, userId: string) {
  const db = getDb();
  const id = uuidv4();
  const entryNumber = getNextNumber('JE', 'journal_entries', 'entry_number');

  const totalDebit = input.lines.reduce((s, l) => s + l.debit, 0);
  const totalCredit = input.lines.reduce((s, l) => s + l.credit, 0);
  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error(`Journal entry not balanced: debit=${totalDebit}, credit=${totalCredit}`);
  }

  const txn = db.transaction(() => {
    db.prepare(`
      INSERT INTO journal_entries (id, entry_number, entry_date, description, reference_type, reference_id, status, created_by)
      VALUES (?, ?, ?, ?, ?, ?, 'posted', ?)
    `).run(id, entryNumber, input.entry_date, input.description, input.reference_type, input.reference_id, userId);

    const insertLine = db.prepare(`
      INSERT INTO journal_lines (id, journal_entry_id, account_code, account_name, debit, credit, cost_centre_id, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const line of input.lines) {
      insertLine.run(uuidv4(), id, line.account_code, line.account_name, line.debit, line.credit,
        line.cost_centre_id || null, line.description || null);
    }
  });

  txn();
  return { id, entry_number: entryNumber };
}

export function getJournalEntries(filters?: { status?: string; from?: string; to?: string }) {
  const db = getDb();
  let sql = 'SELECT * FROM journal_entries WHERE 1=1';
  const params: string[] = [];
  if (filters?.status) { sql += ' AND status = ?'; params.push(filters.status); }
  if (filters?.from) { sql += ' AND entry_date >= ?'; params.push(filters.from); }
  if (filters?.to) { sql += ' AND entry_date <= ?'; params.push(filters.to); }
  sql += ' ORDER BY entry_date DESC, created_at DESC';
  return db.prepare(sql).all(...params);
}

export function getJournalEntryById(id: string) {
  const entry = getDb().prepare('SELECT * FROM journal_entries WHERE id = ?').get(id);
  if (!entry) return null;
  const lines = getDb().prepare(`
    SELECT jl.*, cc.name as cost_centre_name FROM journal_lines jl
    LEFT JOIN cost_centres cc ON jl.cost_centre_id = cc.id
    WHERE jl.journal_entry_id = ?
  `).all(id);
  return { ...entry as object, lines };
}

export function getCostCentreConsumption(costCentreId: string, from: string, to: string) {
  return getDb().prepare(`
    SELECT i.sku, i.name, SUM(ABS(sm.quantity)) as total_quantity,
           SUM(ABS(sm.quantity) * sm.unit_cost) as total_cost
    FROM stock_movements sm
    JOIN items i ON sm.item_id = i.id
    WHERE sm.cost_centre_id = ? AND sm.movement_type = 'issue'
      AND sm.created_at >= ? AND sm.created_at <= ?
    GROUP BY i.id ORDER BY total_cost DESC
  `).all(costCentreId, from, to);
}

export function getBudgetVariance(month: string) {
  return getDb().prepare(`
    SELECT cc.id, cc.code, cc.name, cc.monthly_budget,
           COALESCE(SUM(jl.debit), 0) as actual_consumption,
           cc.monthly_budget - COALESCE(SUM(jl.debit), 0) as variance
    FROM cost_centres cc
    LEFT JOIN journal_lines jl ON jl.cost_centre_id = cc.id
      AND jl.debit > 0
      AND strftime('%Y-%m', (SELECT entry_date FROM journal_entries WHERE id = jl.journal_entry_id)) = ?
    WHERE cc.active = 1
    GROUP BY cc.id ORDER BY cc.name
  `).all(month);
}

export function markEntriesExported(entryIds: string[], format: string) {
  const db = getDb();
  const stmt = db.prepare(`
    UPDATE journal_entries SET status = 'exported', exported_at = datetime('now'), export_format = ? WHERE id = ?
  `);
  const txn = db.transaction(() => {
    for (const id of entryIds) stmt.run(format, id);
  });
  txn();
}
