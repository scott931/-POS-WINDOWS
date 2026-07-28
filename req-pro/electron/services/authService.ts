import bcrypt from 'bcryptjs';
import { getDb, logAudit } from '../database';

export type UserRole =
  | 'admin'
  | 'director'
  | 'accountant'
  | 'store_manager'
  | 'store_keeper'
  | 'receiving_person';

export interface User {
  id: string;
  username: string;
  full_name: string;
  role: UserRole;
  email: string | null;
  phone: string | null;
  active: number;
}

const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: ['*'],
  director: ['reports', 'dashboard'],
  accountant: ['reports', 'dashboard', 'exports', 'journal', 'period_close'],
  store_manager: [
    'grn_approve', 'requisition_approve', 'stock_adjust', 'stock_take',
    'suppliers', 'reports', 'dashboard', 'returns', 'po',
  ],
  store_keeper: ['grn_create', 'grn_finalize', 'issue_stock', 'stock_view', 'returns_create', 'requisition_view'],
  receiving_person: ['grn_create', 'quality_log'],
};

export function login(username: string, password: string): { success: boolean; user?: User; error?: string } {
  const db = getDb();
  const row = db.prepare(`
    SELECT id, username, password_hash, full_name, role, email, phone, active
    FROM users WHERE username = ? AND active = 1
  `).get(username) as (User & { password_hash: string }) | undefined;

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return { success: false, error: 'Invalid username or password' };
  }

  const { password_hash, ...user } = row;
  logAudit(user.id, 'LOGIN', 'user', user.id);
  return { success: true, user };
}

export function getUsers(): User[] {
  return getDb().prepare(`
    SELECT id, username, full_name, role, email, phone, active FROM users ORDER BY full_name
  `).all() as User[];
}

export function getUserById(id: string): User | undefined {
  return getDb().prepare(`
    SELECT id, username, full_name, role, email, phone, active FROM users WHERE id = ?
  `).get(id) as User | undefined;
}

export function hasPermission(role: UserRole, permission: string): boolean {
  const perms = ROLE_PERMISSIONS[role];
  return perms.includes('*') || perms.includes(permission);
}

export function getPermissions(role: UserRole): string[] {
  return ROLE_PERMISSIONS[role];
}

export function createUser(data: {
  username: string;
  password: string;
  full_name: string;
  role: UserRole;
  email?: string;
  phone?: string;
}, createdBy: string): User {
  const db = getDb();
  const { v4: uuidv4 } = require('uuid');
  const id = uuidv4();
  const hash = bcrypt.hashSync(data.password, 10);

  db.prepare(`
    INSERT INTO users (id, username, password_hash, full_name, role, email, phone)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, data.username, hash, data.full_name, data.role, data.email || null, data.phone || null);

  logAudit(createdBy, 'CREATE', 'user', id, null, data);
  return getUserById(id)!;
}

export function updateUser(id: string, data: Partial<{ full_name: string; role: UserRole; email: string; phone: string; active: number }>, updatedBy: string): void {
  const db = getDb();
  const fields: string[] = [];
  const values: unknown[] = [];

  for (const [key, val] of Object.entries(data)) {
    if (val !== undefined) {
      fields.push(`${key} = ?`);
      values.push(val);
    }
  }
  if (fields.length === 0) return;

  fields.push("updated_at = datetime('now')");
  values.push(id);
  db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  logAudit(updatedBy, 'UPDATE', 'user', id, null, data);
}

export function changePassword(userId: string, newPassword: string): void {
  const hash = bcrypt.hashSync(newPassword, 10);
  getDb().prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(hash, userId);
}
