import { useEffect, useState } from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { PageHeader, LoadingSpinner } from '../components/UI';
import { SyncStatus } from '../types';

export default function SyncStatusPage() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [queue, setQueue] = useState<unknown[]>([]);
  const [settings, setSettings] = useState({ sync_enabled: false, sync_api_url: '' });
  const [syncResult, setSyncResult] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [s, q, sett] = await Promise.all([
      window.reqPro.sync.status(),
      window.reqPro.sync.queue(50),
      window.reqPro.settings.get(),
    ]);
    setStatus(s as SyncStatus);
    setQueue(q as unknown[]);
    setSettings({
      sync_enabled: sett.sync_enabled === 'true',
      sync_api_url: sett.sync_api_url || '',
    });
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSync = async () => {
    const result = await window.reqPro.sync.process() as { processed: number; failed: number; errors: string[] };
    setSyncResult(`Processed: ${result.processed}, Failed: ${result.failed}${result.errors.length ? ' — ' + result.errors.join('; ') : ''}`);
    load();
  };

  const saveSettings = async () => {
    await window.reqPro.sync.settings(settings);
    load();
  };

  if (loading || !status) return <LoadingSpinner />;

  return (
    <div>
      <PageHeader title="Sync Status" subtitle="Offline-first data sync when internet is available"
        actions={
          <button className="btn-primary" onClick={handleSync}><RefreshCw size={16} /> Sync Now</button>
        }
      />

      {syncResult && <div className="bg-blue-50 text-blue-700 p-3 rounded-lg mb-4 text-sm">{syncResult}</div>}

      <div className="grid grid-cols-4 gap-4 mb-8">
        <div className="card p-4 flex items-center gap-3">
          {status.isOnline ? <Wifi className="text-green-600" /> : <WifiOff className="text-red-600" />}
          <div>
            <p className="text-sm text-gray-500">Connection</p>
            <p className="font-semibold">{status.isOnline ? 'Online' : 'Offline'}</p>
          </div>
        </div>
        <div className="card p-4">
          <p className="text-sm text-gray-500">Pending</p>
          <p className="text-2xl font-bold text-yellow-600">{status.pendingCount}</p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-gray-500">Failed</p>
          <p className="text-2xl font-bold text-red-600">{status.failedCount}</p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-gray-500">Last Sync</p>
          <p className="font-semibold text-sm">{status.lastSyncAt || 'Never'}</p>
        </div>
      </div>

      <div className="card p-6 mb-8">
        <h3 className="font-semibold mb-4">Sync Configuration</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={settings.sync_enabled}
                onChange={e => setSettings({ ...settings, sync_enabled: e.target.checked })} />
              Enable cloud sync
            </label>
          </div>
          <div>
            <label className="label">API URL</label>
            <input className="input" placeholder="https://api.yourserver.com"
              value={settings.sync_api_url}
              onChange={e => setSettings({ ...settings, sync_api_url: e.target.value })} />
          </div>
        </div>
        <button className="btn-primary mt-4" onClick={saveSettings}>Save Settings</button>
      </div>

      <div className="card">
        <div className="p-4 border-b"><h3 className="font-semibold">Sync Queue</h3></div>
        <div className="table-container border-0">
          <table className="data-table">
            <thead><tr><th>Entity</th><th>Action</th><th>Status</th><th>Retries</th><th>Error</th><th>Created</th></tr></thead>
            <tbody>
              {(queue as Array<{ entity_type: string; action: string; status: string; retries: number; last_error: string; created_at: string }>).map((q, i) => (
                <tr key={i}>
                  <td className="capitalize">{q.entity_type}</td>
                  <td>{q.action}</td>
                  <td><span className={`text-xs capitalize ${q.status === 'failed' ? 'text-red-600' : q.status === 'pending' ? 'text-yellow-600' : 'text-green-600'}`}>{q.status}</span></td>
                  <td>{q.retries}</td>
                  <td className="text-xs text-red-500">{q.last_error || '—'}</td>
                  <td className="text-xs">{q.created_at}</td>
                </tr>
              ))}
              {queue.length === 0 && <tr><td colSpan={6} className="text-center text-gray-400 py-6">Queue is empty — all data saved locally</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
