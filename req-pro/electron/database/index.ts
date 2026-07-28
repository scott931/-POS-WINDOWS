import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { app } from 'electron';
import { seedDatabase } from './seed';

let db: Database.Database | null = null;

export function getDbPath(): string {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'reqpro.db');
}

export function getDb(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
}

export function initDatabase(): Database.Database {
  const dbPath = getDbPath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schema);

  const seeded = db.prepare("SELECT value FROM settings WHERE key = 'seeded'").get() as { value: string } | undefined;
  if (!seeded) {
    seedDatabase(db);
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('seeded', 'true')").run();
  }

  return db;
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
  }
}

export function logAudit(
  userId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  oldValues?: unknown,
  newValues?: unknown
): void {
  const database = getDb();
  const { v4: uuidv4 } = require('uuid');
  database.prepare(`
    INSERT INTO audit_log (id, user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    uuidv4(),
    userId,
    action,
    entityType,
    entityId,
    oldValues ? JSON.stringify(oldValues) : null,
    newValues ? JSON.stringify(newValues) : null
  );
}

export function getNextNumber(prefix: string, table: string, column: string): string {
  const database = getDb();
  const year = new Date().getFullYear();
  const pattern = `${prefix}-${year}-%`;
  const row = database.prepare(`
    SELECT ${column} as num FROM ${table}
    WHERE ${column} LIKE ?
    ORDER BY ${column} DESC LIMIT 1
  `).get(pattern) as { num: string } | undefined;

  let seq = 1;
  if (row?.num) {
    const parts = row.num.split('-');
    seq = parseInt(parts[parts.length - 1], 10) + 1;
  }
  return `${prefix}-${year}-${String(seq).padStart(5, '0')}`;
}

export function enqueueSync(entityType: string, entityId: string, action: string, payload: unknown): void {
  const database = getDb();
  const { v4: uuidv4 } = require('uuid');
  database.prepare(`
    INSERT INTO sync_queue (id, entity_type, entity_id, action, payload, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
  `).run(uuidv4(), entityType, entityId, action, JSON.stringify(payload));
}
