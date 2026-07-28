import { useEffect, useState } from 'react';
import { PageHeader } from '../components/UI';
import { useFont } from '../context/FontContext';
import { AppFont } from '../theme/fonts';

const FONT_GROUPS: { key: AppFont['category']; label: string }[] = [
  { key: 'bundled', label: 'Bundled' },
  { key: 'sans', label: 'Windows · Sans-serif' },
  { key: 'serif', label: 'Windows · Serif' },
  { key: 'mono', label: 'Windows · Monospace' },
];

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const { fonts, fontId, setFont } = useFont();

  useEffect(() => {
    window.reqPro.settings.get().then(setSettings);
  }, []);

  const handleSave = async () => {
    for (const [key, value] of Object.entries(settings)) {
      await window.reqPro.settings.update(key, value);
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div>
      <PageHeader title="Settings" subtitle="System configuration" />

      <div className="card p-6 max-w-2xl">
        <div className="space-y-4">
          <div>
            <label className="label">Company Name</label>
            <input className="input" value={settings.company_name || ''}
              onChange={e => setSettings({ ...settings, company_name: e.target.value })} />
          </div>
          <div>
            <label className="label">Branch Name</label>
            <input className="input" value={settings.branch_name || ''}
              onChange={e => setSettings({ ...settings, branch_name: e.target.value })} />
          </div>
          <div>
            <label className="label">Branch Code</label>
            <input className="input" value={settings.branch_code || ''}
              onChange={e => setSettings({ ...settings, branch_code: e.target.value })} />
          </div>
          <div>
            <label className="label">Currency</label>
            <input className="input" value={settings.currency || 'KES'} disabled />
          </div>
          <div>
            <label className="label">Stock Valuation Method</label>
            <select className="input" value={settings.valuation_method || 'weighted_average'}
              onChange={e => setSettings({ ...settings, valuation_method: e.target.value })}>
              <option value="weighted_average">Weighted Average</option>
              <option value="fifo">FIFO</option>
            </select>
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={settings.low_stock_alert === 'true'}
                onChange={e => setSettings({ ...settings, low_stock_alert: String(e.target.checked) })} />
              Enable low stock alerts
            </label>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button className="btn-primary" onClick={handleSave}>Save Settings</button>
          {saved && <span className="text-sm text-green-600">Settings saved</span>}
        </div>
      </div>

      <div className="card p-6 max-w-2xl mt-6">
        <h3 className="font-semibold mb-1">Display Font</h3>
        <p className="text-sm text-gray-500 mb-4">
          Choose the font used across the app. Windows-provided fonts need no download. Your choice is saved for your account on this computer and applies instantly.
        </p>

        <div className="space-y-5">
          {FONT_GROUPS.map(group => {
            const groupFonts = fonts.filter(f => f.category === group.key);
            if (groupFonts.length === 0) return null;
            return (
              <div key={group.key}>
                <div className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">{group.label}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {groupFonts.map(font => {
                    const active = font.id === fontId;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => setFont(font.id)}
                        style={{ fontFamily: font.stack }}
                        className={`flex flex-col items-start rounded-lg border px-4 py-3 text-left transition-colors ${
                          active
                            ? 'border-brand-500 ring-1 ring-brand-500 bg-brand-50'
                            : 'border-gray-200 hover:border-brand-300 hover:bg-gray-50'
                        }`}
                      >
                        <span className="text-sm font-medium text-gray-900">{font.label}</span>
                        <span className="text-base text-gray-600">AaBbCc 0123 — Sample</span>
                        {active && <span className="mt-1 text-xs font-medium text-brand-600">Selected</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card p-6 max-w-2xl mt-6">
        <h3 className="font-semibold mb-2">About REQ PRO</h3>
        <p className="text-sm text-gray-600">Version 1.0.0 · Offline-first Store Requisition System</p>
        <p className="text-sm text-gray-500 mt-2">
          Platform: Windows 10/11 · Database: SQLite (local) · Sync: Background queue
        </p>
      </div>
    </div>
  );
}
