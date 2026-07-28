import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader, LoadingSpinner } from '../components/UI';

export default function Suppliers() {
  const { user } = useAuth();
  const [suppliers, setSuppliers] = useState<unknown[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ code: '', name: '', contact_person: '', phone: '', email: '', payment_terms: 'Net 30', tax_pin: '' });
  const [loading, setLoading] = useState(true);

  const load = () => {
    window.reqPro.suppliers.list().then(data => { setSuppliers(data as unknown[]); setLoading(false); });
  };

  useEffect(load, []);

  const handleCreate = async () => {
    if (!user || !form.code || !form.name) return;
    await window.reqPro.suppliers.create(form, user.id);
    setShowForm(false);
    setForm({ code: '', name: '', contact_person: '', phone: '', email: '', payment_terms: 'Net 30', tax_pin: '' });
    load();
  };

  return (
    <div>
      <PageHeader title="Suppliers" subtitle="Manage supplier database and contacts"
        actions={<button className="btn-primary" onClick={() => setShowForm(true)}><Plus size={16} /> Add Supplier</button>} />

      {showForm && (
        <div className="card p-6 mb-6 grid grid-cols-3 gap-4">
          <div><label className="label">Code *</label><input className="input" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} /></div>
          <div><label className="label">Name *</label><input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label">Contact Person</label><input className="input" value={form.contact_person} onChange={e => setForm({ ...form, contact_person: e.target.value })} /></div>
          <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">Email</label><input className="input" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="label">Tax PIN</label><input className="input" value={form.tax_pin} onChange={e => setForm({ ...form, tax_pin: e.target.value })} /></div>
          <div><label className="label">Payment Terms</label><input className="input" value={form.payment_terms} onChange={e => setForm({ ...form, payment_terms: e.target.value })} /></div>
          <div className="col-span-3 flex gap-2">
            <button className="btn-primary" onClick={handleCreate}>Save Supplier</button>
            <button className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </div>
      )}

      {loading ? <LoadingSpinner /> : (
        <div className="table-container">
          <table className="data-table">
            <thead><tr><th>Code</th><th>Name</th><th>Contact</th><th>Phone</th><th>Terms</th><th>Tax PIN</th></tr></thead>
            <tbody>
              {(suppliers as Array<{ code: string; name: string; contact_person: string; phone: string; payment_terms: string; tax_pin: string }>).map(s => (
                <tr key={s.code}>
                  <td className="font-medium">{s.code}</td><td>{s.name}</td><td>{s.contact_person || '—'}</td>
                  <td>{s.phone || '—'}</td><td>{s.payment_terms}</td><td>{s.tax_pin || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
