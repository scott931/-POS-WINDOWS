import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader, LoadingSpinner } from '../components/UI';
import { formatCurrency } from '../types';

interface LineItem {
  item_id: string;
  item_name?: string;
  sku?: string;
  received_quantity: number;
  accepted_quantity: number;
  rejected_quantity: number;
  unit_price: number;
  batch_number: string;
  expiry_date: string;
}

export default function GRNForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isNew = !id || id === 'new';

  const [suppliers, setSuppliers] = useState<Array<{ id: string; name: string }>>([]);
  const [items, setItems] = useState<Array<{ id: string; name: string; sku: string; unit_cost: number }>>([]);
  const [grn, setGrn] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState({
    supplier_id: '', delivery_date: new Date().toISOString().split('T')[0],
    invoice_number: '', transport_cost: 0, insurance_cost: 0, tax_amount: 0, notes: '',
  });
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      window.reqPro.suppliers.list(),
      window.reqPro.stock.items({}),
    ]).then(([sups, its]) => {
      setSuppliers(sups as Array<{ id: string; name: string }>);
      setItems(its as Array<{ id: string; name: string; sku: string; unit_cost: number }>);
    });
    if (!isNew && id) {
      window.reqPro.grn.get(id).then(data => {
        const g = data as Record<string, unknown> & { items: LineItem[] };
        setGrn(g);
        setForm({
          supplier_id: g.supplier_id as string,
          delivery_date: g.delivery_date as string,
          invoice_number: (g.invoice_number as string) || '',
          transport_cost: g.transport_cost as number,
          insurance_cost: g.insurance_cost as number,
          tax_amount: g.tax_amount as number,
          notes: (g.notes as string) || '',
        });
        setLineItems(g.items);
      });
    }
  }, [id, isNew]);

  const addLine = () => {
    if (items.length === 0) return;
    const item = items[0];
    setLineItems([...lineItems, {
      item_id: item.id, item_name: item.name, sku: item.sku,
      received_quantity: 1, accepted_quantity: 1, rejected_quantity: 0,
      unit_price: item.unit_cost, batch_number: '', expiry_date: '',
    }]);
  };

  const updateLine = (idx: number, field: keyof LineItem, value: unknown) => {
    const updated = [...lineItems];
    updated[idx] = { ...updated[idx], [field]: value };
    if (field === 'received_quantity') {
      updated[idx].accepted_quantity = value as number;
    }
    setLineItems(updated);
  };

  const handleSave = async () => {
    if (!user || !form.supplier_id || lineItems.length === 0) return;
    setSaving(true);
    try {
      const result = await window.reqPro.grn.create({
        ...form,
        items: lineItems.map(l => ({
          item_id: l.item_id,
          received_quantity: l.received_quantity,
          accepted_quantity: l.accepted_quantity,
          rejected_quantity: l.rejected_quantity,
          unit_price: l.unit_price,
          batch_number: l.batch_number || undefined,
          expiry_date: l.expiry_date || undefined,
        })),
      }, user.id);
      navigate(`/grn/${(result as { id: string }).id}`);
    } finally {
      setSaving(false);
    }
  };

  if (!isNew && !grn) return <LoadingSpinner />;

  return (
    <div>
      <PageHeader
        title={isNew ? 'Create GRN' : `GRN ${(grn as { grn_number?: string })?.grn_number}`}
        actions={
          <button className="btn-secondary" onClick={() => navigate('/grn')}>
            <ArrowLeft size={16} /> Back
          </button>
        }
      />

      {isNew ? (
        <div className="card p-6 max-w-4xl">
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="label">Supplier *</label>
              <select className="input" value={form.supplier_id}
                onChange={e => setForm({ ...form, supplier_id: e.target.value })}>
                <option value="">Select supplier</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Delivery Date</label>
              <input type="date" className="input" value={form.delivery_date}
                onChange={e => setForm({ ...form, delivery_date: e.target.value })} />
            </div>
            <div>
              <label className="label">Invoice Number</label>
              <input className="input" value={form.invoice_number}
                onChange={e => setForm({ ...form, invoice_number: e.target.value })} />
            </div>
            <div>
              <label className="label">Transport Cost (KES)</label>
              <input type="number" className="input" value={form.transport_cost}
                onChange={e => setForm({ ...form, transport_cost: +e.target.value })} />
            </div>
            <div>
              <label className="label">Insurance Cost (KES)</label>
              <input type="number" className="input" value={form.insurance_cost}
                onChange={e => setForm({ ...form, insurance_cost: +e.target.value })} />
            </div>
            <div>
              <label className="label">Tax Amount (KES)</label>
              <input type="number" className="input" value={form.tax_amount}
                onChange={e => setForm({ ...form, tax_amount: +e.target.value })} />
            </div>
          </div>

          <h3 className="font-semibold mb-3">Line Items</h3>
          {lineItems.map((line, idx) => (
            <div key={idx} className="grid grid-cols-6 gap-2 mb-2 items-end">
              <div className="col-span-2">
                <label className="label">Item</label>
                <select className="input" value={line.item_id}
                  onChange={e => {
                    const item = items.find(i => i.id === e.target.value);
                    updateLine(idx, 'item_id', e.target.value);
                    if (item) updateLine(idx, 'unit_price', item.unit_cost);
                  }}>
                  {items.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Received</label>
                <input type="number" className="input" value={line.received_quantity}
                  onChange={e => updateLine(idx, 'received_quantity', +e.target.value)} />
              </div>
              <div>
                <label className="label">Rejected</label>
                <input type="number" className="input" value={line.rejected_quantity}
                  onChange={e => updateLine(idx, 'rejected_quantity', +e.target.value)} />
              </div>
              <div>
                <label className="label">Unit Price</label>
                <input type="number" className="input" value={line.unit_price}
                  onChange={e => updateLine(idx, 'unit_price', +e.target.value)} />
              </div>
              <button className="btn-danger btn-sm" onClick={() => setLineItems(lineItems.filter((_, i) => i !== idx))}>×</button>
            </div>
          ))}
          <button className="btn-secondary btn-sm mt-2" onClick={addLine}>+ Add Item</button>

          <div className="mt-6 flex justify-end">
            <button className="btn-primary" onClick={handleSave} disabled={saving}>
              <Save size={16} /> {saving ? 'Saving...' : 'Save GRN'}
            </button>
          </div>
        </div>
      ) : (
        <div className="card p-6">
          <div className="grid grid-cols-3 gap-4 mb-6 text-sm">
            <div><span className="text-gray-500">Supplier:</span> {(grn as { supplier_name: string }).supplier_name}</div>
            <div><span className="text-gray-500">Delivery:</span> {form.delivery_date}</div>
            <div><span className="text-gray-500">Total:</span> {formatCurrency((grn as { total_amount: number }).total_amount)}</div>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead><tr><th>Item</th><th>Received</th><th>Accepted</th><th>Rejected</th><th>Unit Price</th><th>Landed Cost</th></tr></thead>
              <tbody>
                {lineItems.map((l, i) => (
                  <tr key={i}>
                    <td>{l.item_name || l.sku}</td>
                    <td>{l.received_quantity}</td>
                    <td>{l.accepted_quantity}</td>
                    <td>{l.rejected_quantity}</td>
                    <td>{formatCurrency(l.unit_price)}</td>
                    <td>{formatCurrency((l as { landed_cost?: number }).landed_cost || l.unit_price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
