import { useEffect, useState } from 'react';
import { PageHeader, LoadingSpinner } from '../components/UI';
import { formatCurrency } from '../types';

const REPORTS = [
  { id: 'grnRegister', label: 'Goods Received Register', desc: 'All GRNs by date, supplier, value' },
  { id: 'reqSummary', label: 'Requisition Summary', desc: 'Issues by department and date range' },
  { id: 'variance', label: 'Actual vs Issued Variance', desc: 'Compare issued vs actual consumption' },
  { id: 'supplierPerf', label: 'Supplier Performance', desc: 'Delivery and quality metrics' },
  { id: 'stockAging', label: 'Stock Aging Report', desc: 'Slow-moving and near-expiry items' },
  { id: 'turnover', label: 'Inventory Turnover', desc: 'Turnover ratio by category' },
  { id: 'budgetVariance', label: 'Cost Centre Consumption', desc: 'Monthly budget comparison' },
  { id: 'auditTrail', label: 'Audit Trail', desc: 'All system transactions with user/timestamp' },
];

export default function Reports() {
  const [activeReport, setActiveReport] = useState('grnRegister');
  const [data, setData] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(false);

  const loadReport = async (id: string) => {
    setLoading(true);
    setActiveReport(id);
    let result: unknown;
    const month = new Date().toISOString().slice(0, 7);
    switch (id) {
      case 'grnRegister': result = await window.reqPro.reports.grnRegister(); break;
      case 'reqSummary': result = await window.reqPro.reports.reqSummary(); break;
      case 'variance': result = await window.reqPro.reports.variance(); break;
      case 'supplierPerf': result = await window.reqPro.reports.supplierPerf(); break;
      case 'stockAging': result = await window.reqPro.reports.stockAging(); break;
      case 'turnover': result = await window.reqPro.reports.turnover(6); break;
      case 'budgetVariance': result = await window.reqPro.reports.budgetVariance(month); break;
      case 'auditTrail': result = await window.reqPro.reports.auditTrail(); break;
      default: result = [];
    }
    setData(result as unknown[]);
    setLoading(false);
  };

  useEffect(() => { loadReport('grnRegister'); }, []);

  const columns = data.length > 0 ? Object.keys(data[0] as object) : [];

  const formatCell = (key: string, val: unknown) => {
    if (val === null || val === undefined) return '—';
    if (typeof val === 'number' && (key.includes('amount') || key.includes('cost') || key.includes('value') || key.includes('budget') || key.includes('consumption') || key.includes('variance'))) {
      return formatCurrency(val);
    }
    return String(val);
  };

  return (
    <div>
      <PageHeader title="Reports" subtitle="Standard reporting suite for restaurant inventory" />

      <div className="grid grid-cols-4 gap-6">
        <div className="col-span-1 space-y-1">
          {REPORTS.map(r => (
            <button key={r.id} onClick={() => loadReport(r.id)}
              className={`w-full text-left p-3 rounded-lg text-sm transition-colors ${
                activeReport === r.id ? 'bg-brand-50 text-brand-800 border border-brand-200' : 'hover:bg-gray-50'
              }`}>
              <div className="font-medium">{r.label}</div>
              <div className="text-xs text-gray-400 mt-0.5">{r.desc}</div>
            </button>
          ))}
        </div>

        <div className="col-span-3 card">
          {loading ? <LoadingSpinner /> : data.length === 0 ? (
            <p className="text-center text-gray-400 py-12">No data for this report</p>
          ) : (
            <div className="table-container border-0 max-h-[600px] overflow-y-auto">
              <table className="data-table">
                <thead><tr>{columns.map(c => <th key={c}>{c.replace(/_/g, ' ')}</th>)}</tr></thead>
                <tbody>
                  {data.map((row, i) => (
                    <tr key={i}>
                      {columns.map(c => (
                        <td key={c}>{formatCell(c, (row as Record<string, unknown>)[c])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
