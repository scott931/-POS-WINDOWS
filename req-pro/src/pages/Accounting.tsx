import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { PageHeader, LoadingSpinner } from '../components/UI';
import { formatCurrency, formatDate } from '../types';

export default function Accounting() {
  const [journals, setJournals] = useState<unknown[]>([]);
  const [budgetVariance, setBudgetVariance] = useState<unknown[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [exportMsg, setExportMsg] = useState('');

  const month = new Date().toISOString().slice(0, 7);

  useEffect(() => {
    Promise.all([
      window.reqPro.accounting.journals({}),
      window.reqPro.accounting.budgetVariance(month),
    ]).then(([j, b]) => {
      setJournals(j as unknown[]);
      setBudgetVariance(b as unknown[]);
      setLoading(false);
    });
  }, [month]);

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  const exportEntries = async (format: 'sageCSV' | 'quickbooksIIF' | 'sageXML') => {
    const ids = Array.from(selected);
    if (ids.length === 0) { setExportMsg('Select entries to export'); return; }

    let content: string;
    let ext: string;
    if (format === 'sageCSV') { content = await window.reqPro.export.sageCSV(ids) as string; ext = 'csv'; }
    else if (format === 'quickbooksIIF') { content = await window.reqPro.export.quickbooksIIF(ids) as string; ext = 'iif'; }
    else { content = await window.reqPro.export.sageXML(ids) as string; ext = 'xml'; }

    const path = await window.reqPro.export.save(content, 'journal_export', ext) as string;
    setExportMsg(`Exported to ${path}`);
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <PageHeader title="Cost Centre Accounting" subtitle="Double-entry journal entries and budget tracking" />

      <h3 className="font-semibold mb-3">Budget Variance — {month}</h3>
      <div className="table-container mb-8">
        <table className="data-table">
          <thead><tr><th>Cost Centre</th><th>Budget</th><th>Actual</th><th>Variance</th><th>% Used</th></tr></thead>
          <tbody>
            {(budgetVariance as Array<{ name: string; monthly_budget: number; actual_consumption: number; variance: number }>).map(b => (
              <tr key={b.name}>
                <td className="font-medium">{b.name}</td>
                <td>{formatCurrency(b.monthly_budget)}</td>
                <td>{formatCurrency(b.actual_consumption)}</td>
                <td className={b.variance < 0 ? 'text-red-600' : 'text-green-600'}>{formatCurrency(b.variance)}</td>
                <td>{b.monthly_budget > 0 ? ((b.actual_consumption / b.monthly_budget) * 100).toFixed(1) : 0}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold">Journal Entries</h3>
        <div className="flex gap-2">
          <button className="btn-secondary btn-sm" onClick={() => exportEntries('sageCSV')}><Download size={14} /> Sage CSV</button>
          <button className="btn-secondary btn-sm" onClick={() => exportEntries('sageXML')}><FileText size={14} /> Sage XML</button>
          <button className="btn-secondary btn-sm" onClick={() => exportEntries('quickbooksIIF')}><Download size={14} /> QuickBooks IIF</button>
          <button className="btn-secondary btn-sm" onClick={() => window.reqPro.export.openFolder()}>Open Exports</button>
        </div>
      </div>
      {exportMsg && <p className="text-sm text-green-600 mb-2">{exportMsg}</p>}

      <div className="table-container">
        <table className="data-table">
          <thead><tr><th></th><th>Entry #</th><th>Date</th><th>Description</th><th>Reference</th><th>Status</th></tr></thead>
          <tbody>
            {(journals as Array<{ id: string; entry_number: string; entry_date: string; description: string; reference_type: string; status: string }>).map(j => (
              <tr key={j.id}>
                <td><input type="checkbox" checked={selected.has(j.id)} onChange={() => toggleSelect(j.id)} /></td>
                <td className="font-medium">{j.entry_number}</td>
                <td>{formatDate(j.entry_date)}</td>
                <td>{j.description}</td>
                <td className="capitalize">{j.reference_type.replace(/_/g, ' ')}</td>
                <td><span className="capitalize text-xs">{j.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
