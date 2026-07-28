import { useEffect, useState } from 'react';
import { PageHeader, LoadingSpinner } from '../components/UI';
import { formatCurrency } from '../types';

export default function StockManagement() {
  const [items, setItems] = useState<unknown[]>([]);
  const [valuation, setValuation] = useState<unknown[]>([]);
  const [tab, setTab] = useState<'inventory' | 'valuation' | 'aging'>('inventory');
  const [aging, setAging] = useState<unknown[]>([]);
  const [showLowOnly, setShowLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      window.reqPro.stock.items(showLowOnly ? { low_stock: true } : {}),
      window.reqPro.stock.valuation(),
      window.reqPro.stock.aging(),
    ]).then(([its, val, ag]) => {
      setItems(its as unknown[]);
      setValuation(val as unknown[]);
      setAging(ag as unknown[]);
      setLoading(false);
    });
  }, [showLowOnly]);

  const totalValue = (valuation as Array<{ total_value: number }>).reduce((s, v) => s + v.total_value, 0);

  return (
    <div>
      <PageHeader title="Stock Management" subtitle={`Total inventory value: ${formatCurrency(totalValue)}`} />

      <div className="mb-4 flex gap-2">
        {(['inventory', 'valuation', 'aging'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`btn-sm btn capitalize ${tab === t ? 'btn-primary' : 'btn-secondary'}`}>{t}</button>
        ))}
        {tab === 'inventory' && (
          <label className="flex items-center gap-2 ml-4 text-sm">
            <input type="checkbox" checked={showLowOnly} onChange={e => setShowLowOnly(e.target.checked)} />
            Low stock only
          </label>
        )}
      </div>

      {loading ? <LoadingSpinner /> : tab === 'inventory' ? (
        <div className="table-container">
          <table className="data-table">
            <thead><tr><th>SKU</th><th>Item</th><th>Category</th><th>Unit</th><th>Stock</th><th>Reorder</th><th>Unit Cost</th><th>Value</th></tr></thead>
            <tbody>
              {(items as Array<{ sku: string; name: string; category: string; unit: string; stock_quantity: number; reorder_level: number; unit_cost: number; is_low_stock: number }>).map(item => (
                <tr key={item.sku} className={item.is_low_stock ? 'bg-red-50' : ''}>
                  <td className="text-gray-500">{item.sku}</td>
                  <td className="font-medium">{item.name}</td>
                  <td>{item.category}</td>
                  <td>{item.unit}</td>
                  <td className={item.is_low_stock ? 'text-red-600 font-bold' : ''}>{item.stock_quantity}</td>
                  <td>{item.reorder_level}</td>
                  <td>{formatCurrency(item.unit_cost)}</td>
                  <td>{formatCurrency(item.stock_quantity * item.unit_cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'valuation' ? (
        <div className="table-container">
          <table className="data-table">
            <thead><tr><th>SKU</th><th>Item</th><th>Category</th><th>Qty</th><th>Unit Cost</th><th>Total Value</th></tr></thead>
            <tbody>
              {(valuation as Array<{ sku: string; name: string; category: string; quantity: number; unit_cost: number; total_value: number }>).map(v => (
                <tr key={v.sku}>
                  <td>{v.sku}</td><td>{v.name}</td><td>{v.category}</td>
                  <td>{v.quantity}</td><td>{formatCurrency(v.unit_cost)}</td>
                  <td className="font-medium">{formatCurrency(v.total_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead><tr><th>Item</th><th>Batch</th><th>Qty</th><th>Days in Stock</th><th>Days to Expiry</th></tr></thead>
            <tbody>
              {(aging as Array<{ item_name: string; batch_number: string; quantity: number; days_in_stock: number; days_to_expiry: number | null }>).map((a, i) => (
                <tr key={i} className={a.days_to_expiry !== null && a.days_to_expiry < 7 ? 'bg-red-50' : ''}>
                  <td>{a.item_name}</td><td>{a.batch_number || '—'}</td><td>{a.quantity}</td>
                  <td>{Math.floor(a.days_in_stock)}</td>
                  <td>{a.days_to_expiry !== null ? Math.floor(a.days_to_expiry) : 'N/A'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
