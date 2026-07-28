import { getDb } from '../database';

export interface SyncStatus {
  isOnline: boolean;
  pendingCount: number;
  failedCount: number;
  lastSyncAt: string | null;
  syncEnabled: boolean;
}

export function getSyncStatus(): SyncStatus {
  const db = getDb();
  const pending = db.prepare("SELECT COUNT(*) as c FROM sync_queue WHERE status = 'pending'").get() as { c: number };
  const failed = db.prepare("SELECT COUNT(*) as c FROM sync_queue WHERE status = 'failed'").get() as { c: number };
  const lastSync = db.prepare("SELECT value FROM settings WHERE key = 'last_sync_at'").get() as { value: string } | undefined;
  const syncEnabled = db.prepare("SELECT value FROM settings WHERE key = 'sync_enabled'").get() as { value: string } | undefined;

  return {
    isOnline: checkOnline(),
    pendingCount: pending.c,
    failedCount: failed.c,
    lastSyncAt: lastSync?.value || null,
    syncEnabled: syncEnabled?.value === 'true',
  };
}

export function getSyncQueue(limit = 50) {
  return getDb().prepare(`
    SELECT * FROM sync_queue ORDER BY
      CASE status WHEN 'failed' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,
      created_at ASC LIMIT ?
  `).all(limit);
}

function checkOnline(): boolean {
  try {
    const { net } = require('electron');
    return net.isOnline();
  } catch {
    return false;
  }
}

export async function processSyncQueue(): Promise<{ processed: number; failed: number; errors: string[] }> {
  const db = getDb();
  const syncEnabled = db.prepare("SELECT value FROM settings WHERE key = 'sync_enabled'").get() as { value: string } | undefined;
  const apiUrl = db.prepare("SELECT value FROM settings WHERE key = 'sync_api_url'").get() as { value: string } | undefined;

  if (syncEnabled?.value !== 'true' || !apiUrl?.value) {
    return { processed: 0, failed: 0, errors: ['Sync not configured'] };
  }

  if (!checkOnline()) {
    return { processed: 0, failed: 0, errors: ['Device is offline'] };
  }

  const pending = db.prepare(`
    SELECT * FROM sync_queue WHERE status IN ('pending', 'failed') AND retries < 5
    ORDER BY created_at ASC LIMIT 20
  `).all() as Array<{ id: string; entity_type: string; entity_id: string; action: string; payload: string; retries: number }>;

  let processed = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const item of pending) {
    db.prepare("UPDATE sync_queue SET status = 'processing' WHERE id = ?").run(item.id);

    try {
      const response = await fetch(`${apiUrl.value}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity_type: item.entity_type,
          entity_id: item.entity_id,
          action: item.action,
          payload: JSON.parse(item.payload),
        }),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      db.prepare(`
        UPDATE sync_queue SET status = 'completed', processed_at = datetime('now') WHERE id = ?
      `).run(item.id);
      processed++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      db.prepare(`
        UPDATE sync_queue SET status = 'failed', retries = retries + 1, last_error = ? WHERE id = ?
      `).run(msg, item.id);
      failed++;
      errors.push(`${item.entity_type}/${item.entity_id}: ${msg}`);
    }
  }

  if (processed > 0) {
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('last_sync_at', datetime('now'))").run();
  }

  return { processed, failed, errors };
}

export function retryFailedSync() {
  getDb().prepare("UPDATE sync_queue SET status = 'pending', retries = 0 WHERE status = 'failed'").run();
}

export function updateSyncSettings(settings: { sync_enabled?: boolean; sync_api_url?: string }) {
  const db = getDb();
  if (settings.sync_enabled !== undefined) {
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('sync_enabled', ?)").run(String(settings.sync_enabled));
  }
  if (settings.sync_api_url !== undefined) {
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('sync_api_url', ?)").run(settings.sync_api_url);
  }
}

export function getSettings() {
  const rows = getDb().prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  return Object.fromEntries(rows.map(r => [r.key, r.value]));
}

export function updateSetting(key: string, value: string) {
  getDb().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
}
