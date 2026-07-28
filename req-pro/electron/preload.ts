import { contextBridge, ipcRenderer } from 'electron';

const api = {
  auth: {
    login: (username: string, password: string) => ipcRenderer.invoke('auth:login', username, password),
    getUsers: () => ipcRenderer.invoke('auth:getUsers'),
    createUser: (data: unknown, createdBy: string) => ipcRenderer.invoke('auth:createUser', data, createdBy),
    updateUser: (id: string, data: unknown, updatedBy: string) => ipcRenderer.invoke('auth:updateUser', id, data, updatedBy),
    getPermissions: (role: string) => ipcRenderer.invoke('auth:getPermissions', role),
  },
  grn: {
    list: (filters?: unknown) => ipcRenderer.invoke('grn:list', filters),
    get: (id: string) => ipcRenderer.invoke('grn:get', id),
    create: (input: unknown, userId: string) => ipcRenderer.invoke('grn:create', input, userId),
    submit: (id: string, userId: string) => ipcRenderer.invoke('grn:submit', id, userId),
    approve: (id: string, userId: string) => ipcRenderer.invoke('grn:approve', id, userId),
    reject: (id: string, userId: string, reason?: string) => ipcRenderer.invoke('grn:reject', id, userId, reason),
    finalize: (id: string, userId: string) => ipcRenderer.invoke('grn:finalize', id, userId),
    qualityIssue: (grnId: string, data: unknown, userId: string) => ipcRenderer.invoke('grn:qualityIssue', grnId, data, userId),
  },
  suppliers: {
    list: () => ipcRenderer.invoke('suppliers:list'),
    create: (data: unknown, userId: string) => ipcRenderer.invoke('suppliers:create', data, userId),
  },
  req: {
    list: (filters?: unknown) => ipcRenderer.invoke('req:list', filters),
    get: (id: string) => ipcRenderer.invoke('req:get', id),
    create: (input: unknown, userId: string) => ipcRenderer.invoke('req:create', input, userId),
    approve: (id: string, userId: string, quantities?: unknown) => ipcRenderer.invoke('req:approve', id, userId, quantities),
    reject: (id: string, userId: string, reason: string) => ipcRenderer.invoke('req:reject', id, userId, reason),
    issue: (reqId: string, items: unknown, userId: string) => ipcRenderer.invoke('req:issue', reqId, items, userId),
    actual: (itemId: string, qty: number, userId: string) => ipcRenderer.invoke('req:actual', itemId, qty, userId),
    return: (itemId: string, qty: number, userId: string) => ipcRenderer.invoke('req:return', itemId, qty, userId),
  },
  costCentres: {
    list: () => ipcRenderer.invoke('costCentres:list'),
  },
  stock: {
    items: (filters?: unknown) => ipcRenderer.invoke('stock:items', filters),
    item: (id: string) => ipcRenderer.invoke('stock:item', id),
    valuation: () => ipcRenderer.invoke('stock:valuation'),
    movements: (itemId?: string, limit?: number) => ipcRenderer.invoke('stock:movements', itemId, limit),
    adjust: (data: unknown, userId: string) => ipcRenderer.invoke('stock:adjust', data, userId),
    approveAdjust: (id: string, userId: string) => ipcRenderer.invoke('stock:approveAdjust', id, userId),
    lowStock: () => ipcRenderer.invoke('stock:lowStock'),
    aging: () => ipcRenderer.invoke('stock:aging'),
    categories: () => ipcRenderer.invoke('stock:categories'),
    createItem: (data: unknown, userId: string) => ipcRenderer.invoke('stock:createItem', data, userId),
  },
  accounting: {
    journals: (filters?: unknown) => ipcRenderer.invoke('accounting:journals', filters),
    journal: (id: string) => ipcRenderer.invoke('accounting:journal', id),
    consumption: (ccId: string, from: string, to: string) => ipcRenderer.invoke('accounting:consumption', ccId, from, to),
    budgetVariance: (month: string) => ipcRenderer.invoke('accounting:budgetVariance', month),
  },
  sync: {
    status: () => ipcRenderer.invoke('sync:status'),
    queue: (limit?: number) => ipcRenderer.invoke('sync:queue', limit),
    process: () => ipcRenderer.invoke('sync:process'),
    retry: () => ipcRenderer.invoke('sync:retry'),
    settings: (settings: unknown) => ipcRenderer.invoke('sync:settings', settings),
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (key: string, value: string) => ipcRenderer.invoke('settings:update', key, value),
  },
  export: {
    sageCSV: (entryIds: string[]) => ipcRenderer.invoke('export:sageCSV', entryIds),
    quickbooksIIF: (entryIds: string[]) => ipcRenderer.invoke('export:quickbooksIIF', entryIds),
    sageXML: (entryIds: string[]) => ipcRenderer.invoke('export:sageXML', entryIds),
    save: (content: string, filename: string, format: string) => ipcRenderer.invoke('export:save', content, filename, format),
    unexported: () => ipcRenderer.invoke('export:unexported'),
    openFolder: () => ipcRenderer.invoke('export:openFolder'),
  },
  reports: {
    dashboard: () => ipcRenderer.invoke('reports:dashboard'),
    grnRegister: (from?: string, to?: string) => ipcRenderer.invoke('reports:grnRegister', from, to),
    reqSummary: (from?: string, to?: string) => ipcRenderer.invoke('reports:reqSummary', from, to),
    variance: (from?: string, to?: string) => ipcRenderer.invoke('reports:variance', from, to),
    supplierPerf: () => ipcRenderer.invoke('reports:supplierPerf'),
    stockAging: () => ipcRenderer.invoke('reports:stockAging'),
    auditTrail: (from?: string, to?: string) => ipcRenderer.invoke('reports:auditTrail', from, to),
    turnover: (months?: number) => ipcRenderer.invoke('reports:turnover', months),
    budgetVariance: (month: string) => ipcRenderer.invoke('reports:budgetVariance', month),
  },
};

contextBridge.exposeInMainWorld('reqPro', api);

export type ReqProAPI = typeof api;
