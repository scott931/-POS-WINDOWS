import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader, StatusBadge, LoadingSpinner } from '../components/UI';
import { formatCurrency } from '../types';

export default function RequisitionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [req, setReq] = useState<Record<string, unknown> | null>(null);

  const load = () => {
    if (id) window.reqPro.req.get(id).then(setReq);
  };

  useEffect(load, [id]);

  const recordActual = async (itemId: string, qty: number) => {
    if (!user) return;
    await window.reqPro.req.actual(itemId, qty, user.id);
    load();
  };

  if (!req) return <LoadingSpinner />;

  const items = (req as { items: Array<{ id: string; item_name: string; sku: string; requested_quantity: number; approved_quantity: number; issued_quantity: number; actual_quantity: number | null; returned_quantity: number; unit_cost: number; available_stock: number }> }).items;

  return (
    <div>
      <PageHeader
        title={`Requisition ${req.req_number as string}`}
        subtitle={`${req.cost_centre_name as string} · ${req.purpose as string || 'No purpose specified'}`}
        actions={
          <button className="btn-secondary" onClick={() => navigate('/requisitions')}>
            <ArrowLeft size={16} /> Back
          </button>
        }
      />

      <div className="card p-4 mb-6 flex gap-6 text-sm">
        <div><span className="text-gray-500">Status:</span> <StatusBadge status={req.status as string} /></div>
        <div><span className="text-gray-500">Budget:</span> {formatCurrency(req.monthly_budget as number)}</div>
        <div><span className="text-gray-500">Required:</span> {req.required_date as string || '—'}</div>
      </div>

      <div className="card">
        <div className="table-container border-0">
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th><th>Requested</th><th>Approved</th><th>Issued</th>
                <th>Actual Used</th><th>Returned</th><th>Variance</th><th>Record Actual</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => {
                const variance = item.issued_quantity > 0
                  ? ((item.issued_quantity - (item.actual_quantity ?? item.issued_quantity)) / item.issued_quantity * 100).toFixed(1)
                  : '0';
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="font-medium">{item.item_name}</div>
                      <div className="text-xs text-gray-400">{item.sku} · Stock: {item.available_stock}</div>
                    </td>
                    <td>{item.requested_quantity}</td>
                    <td>{item.approved_quantity ?? '—'}</td>
                    <td>{item.issued_quantity}</td>
                    <td>{item.actual_quantity ?? '—'}</td>
                    <td>{item.returned_quantity}</td>
                    <td className={+variance > 10 ? 'text-red-600 font-medium' : ''}>{variance}%</td>
                    <td>
                      {item.issued_quantity > 0 && (
                        <input type="number" className="input w-20" placeholder="Qty"
                          defaultValue={item.actual_quantity ?? item.issued_quantity}
                          onBlur={e => recordActual(item.id, +e.target.value)} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
