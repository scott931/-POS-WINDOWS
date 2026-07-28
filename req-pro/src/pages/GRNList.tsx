import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Eye } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader, StatusBadge, LoadingSpinner } from '../components/UI';
import { formatCurrency, formatDate } from '../types';

export default function GRNList() {
  const { user, hasPermission } = useAuth();
  const navigate = useNavigate();
  const [grns, setGrns] = useState<unknown[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    window.reqPro.grn.list(filter ? { status: filter } : {}).then(data => {
      setGrns(data as unknown[]);
      setLoading(false);
    });
  };

  useEffect(load, [filter]);

  const handleAction = async (id: string, action: string) => {
    if (!user) return;
    switch (action) {
      case 'submit': await window.reqPro.grn.submit(id, user.id); break;
      case 'approve': await window.reqPro.grn.approve(id, user.id); break;
      case 'finalize': await window.reqPro.grn.finalize(id, user.id); break;
      case 'reject': await window.reqPro.grn.reject(id, user.id, 'Rejected by manager'); break;
    }
    load();
  };

  return (
    <div>
      <PageHeader
        title="Goods Received Notes"
        subtitle="Receive goods from suppliers with quality control"
        actions={
          hasPermission('grn_create') && (
            <button className="btn-primary" onClick={() => navigate('/grn/new')}>
              <Plus size={16} /> New GRN
            </button>
          )
        }
      />

      <div className="mb-4 flex gap-2">
        {['', 'draft', 'pending_approval', 'approved', 'finalized'].map(s => (
          <button key={s || 'all'} onClick={() => setFilter(s)}
            className={`btn-sm btn ${filter === s ? 'btn-primary' : 'btn-secondary'}`}>
            {s ? s.replace(/_/g, ' ') : 'All'}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner /> : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>GRN #</th><th>Supplier</th><th>Delivery Date</th><th>Invoice</th>
                <th>Status</th><th>Amount</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(grns as Array<{ id: string; grn_number: string; supplier_name: string; delivery_date: string; invoice_number: string; status: string; total_amount: number }>).map(g => (
                <tr key={g.id}>
                  <td className="font-medium">{g.grn_number}</td>
                  <td>{g.supplier_name}</td>
                  <td>{formatDate(g.delivery_date)}</td>
                  <td>{g.invoice_number || '—'}</td>
                  <td><StatusBadge status={g.status} /></td>
                  <td>{formatCurrency(g.total_amount)}</td>
                  <td>
                    <div className="flex gap-1">
                      <button className="btn-sm btn-secondary" onClick={() => navigate(`/grn/${g.id}`)}>
                        <Eye size={14} />
                      </button>
                      {g.status === 'draft' && hasPermission('grn_create') && (
                        <button className="btn-sm btn-primary" onClick={() => handleAction(g.id, 'submit')}>Submit</button>
                      )}
                      {g.status === 'pending_approval' && hasPermission('grn_approve') && (
                        <>
                          <button className="btn-sm btn-primary" onClick={() => handleAction(g.id, 'approve')}>Approve</button>
                          <button className="btn-sm btn-danger" onClick={() => handleAction(g.id, 'reject')}>Reject</button>
                        </>
                      )}
                      {g.status === 'approved' && hasPermission('grn_finalize') && (
                        <button className="btn-sm btn-primary" onClick={() => handleAction(g.id, 'finalize')}>Finalize</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
