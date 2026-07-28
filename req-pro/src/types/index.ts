export interface User {
  id: string;
  username: string;
  full_name: string;
  role: string;
  email: string | null;
  phone: string | null;
  active: number;
}

export interface DashboardStats {
  pendingGRNs: number;
  pendingRequisitions: number;
  lowStockItems: number;
  totalStockValue: number;
  pendingSync: number;
  todayIssues: number;
  monthConsumption: number;
}

export interface SyncStatus {
  isOnline: boolean;
  pendingCount: number;
  failedCount: number;
  lastSyncAt: string | null;
  syncEnabled: boolean;
}

declare global {
  interface Window {
    reqPro: {
      auth: {
        login: (username: string, password: string) => Promise<{ success: boolean; user?: User; error?: string }>;
        getUsers: () => Promise<User[]>;
        createUser: (data: unknown, createdBy: string) => Promise<User>;
        updateUser: (id: string, data: unknown, updatedBy: string) => Promise<void>;
        getPermissions: (role: string) => Promise<string[]>;
      };
      grn: Record<string, (...args: unknown[]) => Promise<unknown>>;
      suppliers: Record<string, (...args: unknown[]) => Promise<unknown>>;
      req: Record<string, (...args: unknown[]) => Promise<unknown>>;
      costCentres: { list: () => Promise<unknown[]> };
      stock: Record<string, (...args: unknown[]) => Promise<unknown>>;
      accounting: Record<string, (...args: unknown[]) => Promise<unknown>>;
      sync: Record<string, (...args: unknown[]) => Promise<unknown>>;
      settings: { get: () => Promise<Record<string, string>>; update: (key: string, value: string) => Promise<void> };
      export: Record<string, (...args: unknown[]) => Promise<unknown>>;
      reports: Record<string, (...args: unknown[]) => Promise<unknown>>;
    };
  }
}

export const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', minimumFractionDigits: 0 }).format(amount);

export const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-KE', { year: 'numeric', month: 'short', day: 'numeric' });

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrator',
  director: 'Director',
  accountant: 'Accountant',
  store_manager: 'Store Manager',
  store_keeper: 'Store Keeper',
  receiving_person: 'Receiving Person',
};

export const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  pending: 'bg-yellow-100 text-yellow-800',
  pending_approval: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-blue-100 text-blue-800',
  finalized: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  issued: 'bg-green-100 text-green-800',
  partially_issued: 'bg-orange-100 text-orange-800',
  closed: 'bg-gray-100 text-gray-600',
};
