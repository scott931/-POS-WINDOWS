import { getDb } from '../database';
import { getJournalEntries, getJournalEntryById, markEntriesExported } from './accountingService';
import fs from 'fs';
import path from 'path';
import { app } from 'electron';

export function exportJournalToSageCSV(entryIds: string[]): string {
  const lines: string[] = ['Date,Reference,Account Code,Account Name,Debit,Credit,Description,Cost Centre'];
  const db = getDb();

  for (const id of entryIds) {
    const entry = getJournalEntryById(id) as { entry_date: string; entry_number: string; lines: Array<{ account_code: string; account_name: string; debit: number; credit: number; description: string; cost_centre_name: string }> } | null;
    if (!entry) continue;

    for (const line of entry.lines) {
      lines.push([
        entry.entry_date,
        entry.entry_number,
        line.account_code,
        `"${line.account_name}"`,
        line.debit.toFixed(2),
        line.credit.toFixed(2),
        `"${line.description || ''}"`,
        `"${line.cost_centre_name || ''}"`,
      ].join(','));
    }
  }

  markEntriesExported(entryIds, 'sage_csv');
  return lines.join('\n');
}

export function exportJournalToQuickBooksIIF(entryIds: string[]): string {
  const lines: string[] = [
    '!TRNS\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tMEMO',
    '!SPL\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tMEMO',
    '!ENDTRNS',
  ];

  for (const id of entryIds) {
    const entry = getJournalEntryById(id) as { entry_date: string; entry_number: string; description: string; lines: Array<{ account_code: string; account_name: string; debit: number; credit: number }> } | null;
    if (!entry) continue;

    const totalDebit = entry.lines.reduce((s, l) => s + l.debit, 0);
    lines.push(`TRNS\tGENERAL JOURNAL\t${entry.entry_date}\t${entry.lines[0]?.account_code || '1300'}\t\t${totalDebit.toFixed(2)}\t${entry.description}`);

    for (const line of entry.lines) {
      const amount = line.debit > 0 ? line.debit : -line.credit;
      lines.push(`SPL\tGENERAL JOURNAL\t${entry.entry_date}\t${line.account_code}\t${line.account_name}\t${amount.toFixed(2)}\t${entry.entry_number}`);
    }
    lines.push('ENDTRNS');
  }

  markEntriesExported(entryIds, 'quickbooks_iif');
  return lines.join('\n');
}

export function exportJournalToSageXML(entryIds: string[]): string {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<JournalEntries>\n';

  for (const id of entryIds) {
    const entry = getJournalEntryById(id) as { entry_number: string; entry_date: string; description: string; lines: Array<{ account_code: string; account_name: string; debit: number; credit: number }> } | null;
    if (!entry) continue;

    xml += `  <JournalEntry reference="${entry.entry_number}" date="${entry.entry_date}">\n`;
    xml += `    <Description>${escapeXml(entry.description)}</Description>\n`;
    xml += '    <Lines>\n';
    for (const line of entry.lines) {
      xml += `      <Line account="${line.account_code}" name="${escapeXml(line.account_name)}" debit="${line.debit.toFixed(2)}" credit="${line.credit.toFixed(2)}"/>\n`;
    }
    xml += '    </Lines>\n';
    xml += '  </JournalEntry>\n';
  }

  xml += '</JournalEntries>';
  markEntriesExported(entryIds, 'sage_xml');
  return xml;
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function exportToCSV(data: Record<string, unknown>[], filename: string): string {
  if (data.length === 0) return '';
  const headers = Object.keys(data[0]);
  const rows = data.map(row => headers.map(h => {
    const val = row[h];
    if (val === null || val === undefined) return '';
    const str = String(val);
    return str.includes(',') ? `"${str}"` : str;
  }).join(','));
  return [headers.join(','), ...rows].join('\n');
}

export function saveExportFile(content: string, filename: string, format: string): string {
  const exportDir = path.join(app.getPath('documents'), 'REQ PRO Exports');
  if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const ext = format === 'iif' ? 'iif' : format === 'xml' ? 'xml' : 'csv';
  const filePath = path.join(exportDir, `${filename}_${timestamp}.${ext}`);
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}

export function getUnexportedJournalEntries() {
  return getJournalEntries({ status: 'posted' });
}

export function exportGRNRegister(from?: string, to?: string): Record<string, unknown>[] {
  const db = getDb();
  let sql = `
    SELECT g.grn_number, g.delivery_date, s.name as supplier, g.invoice_number,
           g.status, g.total_amount, g.approved_at, u.full_name as created_by
    FROM grns g JOIN suppliers s ON g.supplier_id = s.id
    LEFT JOIN users u ON g.created_by = u.id WHERE 1=1
  `;
  const params: string[] = [];
  if (from) { sql += ' AND g.delivery_date >= ?'; params.push(from); }
  if (to) { sql += ' AND g.delivery_date <= ?'; params.push(to); }
  sql += ' ORDER BY g.delivery_date DESC';
  return db.prepare(sql).all(...params) as Record<string, unknown>[];
}

export function exportAuditTrail(from?: string, to?: string, limit = 500): Record<string, unknown>[] {
  const db = getDb();
  let sql = `
    SELECT a.*, u.full_name as user_name FROM audit_log a
    LEFT JOIN users u ON a.user_id = u.id WHERE 1=1
  `;
  const params: unknown[] = [];
  if (from) { sql += ' AND a.created_at >= ?'; params.push(from); }
  if (to) { sql += ' AND a.created_at <= ?'; params.push(to); }
  sql += ' ORDER BY a.created_at DESC LIMIT ?';
  params.push(limit);
  return db.prepare(sql).all(...params) as Record<string, unknown>[];
}
