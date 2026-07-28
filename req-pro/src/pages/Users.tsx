import { useEffect, useState } from 'react';
import { Plus, Pencil } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader, LoadingSpinner } from '../components/UI';
import { User, ROLE_LABELS } from '../types';

interface FormState {
  username: string;
  password: string;
  full_name: string;
  role: string;
  email: string;
  phone: string;
  active: boolean;
}

const emptyForm: FormState = {
  username: '',
  password: '',
  full_name: '',
  role: 'store_keeper',
  email: '',
  phone: '',
  active: true,
};

export default function Users() {
  const { user, hasPermission } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    window.reqPro.auth.getUsers().then(u => { setUsers(u); setLoading(false); });
  }, []);

  if (!hasPermission('*')) {
    return <div className="text-center py-12 text-gray-500">Access denied — Admin only</div>;
  }

  const refresh = () => window.reqPro.auth.getUsers().then(setUsers);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
    setShowForm(true);
  };

  const openEdit = (u: User) => {
    setEditingId(u.id);
    setForm({
      username: u.username,
      password: '',
      full_name: u.full_name,
      role: u.role,
      email: u.email || '',
      phone: u.phone || '',
      active: u.active === 1,
    });
    setError('');
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  };

  const handleSave = async () => {
    if (!user) return;
    if (!form.full_name.trim()) { setError('Full name is required'); return; }
    if (!editingId && (!form.username.trim() || !form.password.trim())) {
      setError('Username and password are required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await window.reqPro.auth.updateUser(editingId, {
          full_name: form.full_name,
          role: form.role,
          email: form.email,
          phone: form.phone,
          active: form.active ? 1 : 0,
        }, user.id);
      } else {
        await window.reqPro.auth.createUser({
          username: form.username,
          password: form.password,
          full_name: form.full_name,
          role: form.role,
          email: form.email,
          phone: form.phone,
        }, user.id);
      }
      await refresh();
      closeForm();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save user');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="User Management" subtitle="Role-based access control"
        actions={<button className="btn-primary" onClick={openCreate}><Plus size={16} /> Add User</button>} />

      {showForm && (
        <div className="card p-6 mb-6">
          <h3 className="font-semibold mb-4">{editingId ? 'Edit User' : 'New User'}</h3>
          {error && (
            <div className="bg-red-50 text-red-700 text-sm p-3 rounded-xl border border-red-100 mb-4">
              {error}
            </div>
          )}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="label">Username</label>
              <input
                className="input"
                value={form.username}
                disabled={!!editingId}
                onChange={e => setForm({ ...form, username: e.target.value })}
              />
              {editingId && <p className="text-xs text-gray-400 mt-1">Username cannot be changed</p>}
            </div>
            {!editingId && (
              <div>
                <label className="label">Password</label>
                <input type="password" className="input" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              </div>
            )}
            <div><label className="label">Full Name</label><input className="input" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></div>
            <div>
              <label className="label">Role</label>
              <select className="input" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div><label className="label">Email</label><input className="input" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
            <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
            {editingId && (
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-sm pb-2">
                  <input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} />
                  Active
                </label>
              </div>
            )}
          </div>
          <div className="flex gap-2 mt-4">
            <button className="btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create User'}
            </button>
            <button className="btn-secondary" onClick={closeForm} disabled={saving}>Cancel</button>
          </div>
        </div>
      )}

      {loading ? <LoadingSpinner /> : (
        <div className="table-container">
          <table className="data-table">
            <thead><tr><th>Username</th><th>Full Name</th><th>Role</th><th>Email</th><th>Phone</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td className="font-medium">{u.username}</td>
                  <td>{u.full_name}</td>
                  <td>{ROLE_LABELS[u.role] || u.role}</td>
                  <td>{u.email || '—'}</td>
                  <td>{u.phone || '—'}</td>
                  <td>{u.active ? <span className="text-green-600 text-xs">Active</span> : <span className="text-red-600 text-xs">Inactive</span>}</td>
                  <td className="text-right">
                    <button className="btn-secondary btn-sm inline-flex items-center gap-1" onClick={() => openEdit(u)}>
                      <Pencil size={14} /> Edit
                    </button>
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
