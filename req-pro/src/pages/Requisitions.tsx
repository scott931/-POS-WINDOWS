import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader, StatusBadge, LoadingSpinner } from '../components/UI';
import { formatCurrency, formatDate } from '../types';

export default function Requisitions() {
  const { user, hasPermission } = useAuth();
  const navigate = useNavigate();
  const [reqs, setReqs] = useState<unknown[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [costCentres, setCostCentres] = useState<Array<{ id: string; name: string }>>([]);
  const [items, setItems] = useState<Array<{ id: string; name: string; sku: string }>>([]);
  const [form, setForm] = useState({ cost_centre_id: '', purpose: '', required_date: '' });
  const [reqItems, setReqItems] = useState<Array<{ item_id: string; requested_quantity: number }>>([]);

  const load = () => {
    setLoading(true);
    window.reqPro.req.list(filter ? { status: filter } : {}).then(data => {
      setReqs(data as unknown[]);
      setLoading(false);
    });
  };

  useEffect(load, [filter]);

  useEffect(() => {
    if (showCreate) {
      Promise.all([window.reqPro.costCentres.list(), window.reqPro.stock.items({})]).then(([cc, its]) => {
        setCostCentres(cc as Array<{ id: string; name: string }>);
        setItems(its as Array<{ id: string; name: string; sku: string }>);
      });
    }
  }, [showCreate]);

  const handleApprove = async (id: string) => {
    if (!user) return;
    await window.reqPro.req.approve(id, user.id);
    load();
  };

  const handleReject = async (id: string) => {
    if (!user) return;
    await window.reqPro.req.reject(id, user.id, 'Insufficient stock or not approved');
    load();
  };

  const handleIssue = async (id: string) => {
    if (!user) return;
    const req = await window.reqPro.req.get(id) as { items: Array<{ id: string; approved_quantity: number; issued_quantity: number }> };
    const issueItems = req.items
      .filter(i => (i.approved_quantity || 0) > i.issued_quantity)
      .map(i => ({ requisition_item_id: i.id, quantity: (i.approved_quantity || 0) - i.issued_quantity }));
    if (issueItems.length === 0) return;
    await window.reqPro.req.issue(id, issueItems, user.id);
    load();
  };

  const handleCreate = async () => {
    if (!user || !form.cost_centre_id || reqItems.length === 0) return;
    await window.reqPro.req.create({
      cost_centre_id: form.cost_centre_id,
      request_date: new Date().toISOString().split('T')[0],
      required_date: form.required_date || undefined,
      purpose: form.purpose,
      items: reqItems,
    }, user.id);
    setShowCreate(false);
    setReqItems([]);
    load();
  };

  return (
    <div>
      <PageHeader
        title="Store Requisitions"
        subtitle="Department requests and stock issuing"
        actions={
          <button className="btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> New Requisition
          </button>
        }
      />

      <div className="mb-4 flex gap-2 flex-wrap">
        {['', 'pending', 'approved', 'partially_issued', 'issued', 'rejected'].map(s => (
          <button key={s || 'all'} onClick={() => setFilter(s)}
            className={`btn-sm btn ${filter === s ? 'btn-primary' : 'btn-secondary'}`}>
            {s ? s.replace(/_/g, ' ') : 'All'}
          </button>
        ))}
      </div>

      {showCreate && (
        <div className="card p-6 mb-6">
          <h3 className="font-semibold mb-4">Create Requisition</h3>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div>
              <label className="label">Cost Centre *</label>
              <select className="input" value={form.cost_centre_id}
                onChange={e => setForm({ ...form, cost_centre_id: e.target.value })}>
                <option value="">Select department</option>
                {costCentres.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Required Date</label>
              <input type="date" className="input" value={form.required_date}
                onChange={e => setForm({ ...form, required_date: e.target.value })} />
            </div>
            <div>
              <label className="label">Purpose</label>
              <input className="input" value={form.purpose}
                onChange={e => setForm({ ...form, purpose: e.target.value })} />
            </div>
          </div>
          {reqItems.map((ri, idx) => (
            <div key={idx} className="flex gap-2 mb-2">
              <select className="input flex-1" value={ri.item_id}
                onChange={e => { const u = [...reqItems]; u[idx].item_id = e.target.value; setReqItems(u); }}>
                {items.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
              <input type="number" className="input w-24" value={ri.requested_quantity}
                onChange={e => { const u = [...reqItems]; u[idx].requested_quantity = +e.target.value; setReqItems(u); }} />
              <button className="btn-danger btn-sm" onClick={() => setReqItems(reqItems.filter((_, i) => i !== idx))}>×</button>
            </div>
          ))}
          <div className="flex gap-2 mt-4">
            <button className="btn-secondary btn-sm" onClick={() => setReqItems([...reqItems, { item_id: items[0]?.id || '', requested_quantity: 1 }])}>+ Add Item</button>
            <button className="btn-primary btn-sm" onClick={handleCreate}>Submit Requisition</button>
            <button className="btn-secondary btn-sm" onClick={() => setShowCreate(false)}>Cancel</button>
          </div>
        </div>
      )}

      {loading ? <LoadingSpinner /> : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr><th>REQ #</th><th>Department</th><th>Date</th><th>Status</th><th>Purpose</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {(reqs as Array<{ id: string; req_number: string; cost_centre_name: string; request_date: string; status: string; purpose: string }>).map(r => (
                <tr key={r.id}>
                  <td className="font-medium">{r.req_number}</td>
                  <td>{r.cost_centre_name}</td>
                  <td>{formatDate(r.request_date)}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>{r.purpose || '—'}</td>
                  <td>
                    <div className="flex gap-1 flex-wrap">
                      <button className="btn-sm btn-secondary" onClick={() => navigate(`/requisitions/${r.id}`)}>View</button>
                      {r.status === 'pending' && hasPermission('requisition_approve') && (
                        <>
                          <button className="btn-sm btn-primary" onClick={() => handleApprove(r.id)}>Approve</button>
                          <button className="btn-sm btn-danger" onClick={() => handleReject(r.id)}>Reject</button>
                        </>
                      )}
                      {['approved', 'partially_issued'].includes(r.status) && hasPermission('issue_stock') && (
                        <button className="btn-sm btn-primary" onClick={() => handleIssue(r.id)}>Issue Stock</button>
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
