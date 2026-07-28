import { ipcMain, shell } from 'electron';
import * as auth from '../services/authService';
import * as grn from '../services/grnService';
import * as req from '../services/requisitionService';
import * as stock from '../services/stockService';
import * as accounting from '../services/accountingService';
import * as sync from '../services/syncService';
import * as exportSvc from '../services/exportService';
import * as reports from '../services/reportService';

export function registerIpcHandlers(): void {
  // Auth
  ipcMain.handle('auth:login', (_, username, password) => auth.login(username, password));
  ipcMain.handle('auth:getUsers', () => auth.getUsers());
  ipcMain.handle('auth:createUser', (_, data, createdBy) => auth.createUser(data, createdBy));
  ipcMain.handle('auth:updateUser', (_, id, data, updatedBy) => auth.updateUser(id, data, updatedBy));
  ipcMain.handle('auth:getPermissions', (_, role) => auth.getPermissions(role));

  // GRN & Suppliers
  ipcMain.handle('grn:list', (_, filters) => grn.getGRNs(filters));
  ipcMain.handle('grn:get', (_, id) => grn.getGRNById(id));
  ipcMain.handle('grn:create', (_, input, userId) => grn.createGRN(input, userId));
  ipcMain.handle('grn:submit', (_, id, userId) => grn.submitGRNForApproval(id, userId));
  ipcMain.handle('grn:approve', (_, id, userId) => grn.approveGRN(id, userId));
  ipcMain.handle('grn:reject', (_, id, userId, reason) => grn.rejectGRN(id, userId, reason));
  ipcMain.handle('grn:finalize', (_, id, userId) => grn.finalizeGRN(id, userId));
  ipcMain.handle('grn:qualityIssue', (_, grnId, data, userId) => grn.addQualityIssue(grnId, data, userId));
  ipcMain.handle('suppliers:list', () => grn.getSuppliers());
  ipcMain.handle('suppliers:create', (_, data, userId) => grn.createSupplier(data, userId));

  // Requisitions
  ipcMain.handle('req:list', (_, filters) => req.getRequisitions(filters));
  ipcMain.handle('req:get', (_, id) => req.getRequisitionById(id));
  ipcMain.handle('req:create', (_, input, userId) => req.createRequisition(input, userId));
  ipcMain.handle('req:approve', (_, id, userId, quantities) => req.approveRequisition(id, userId, quantities));
  ipcMain.handle('req:reject', (_, id, userId, reason) => req.rejectRequisition(id, userId, reason));
  ipcMain.handle('req:issue', (_, reqId, items, userId) => req.issueStock(reqId, items, userId));
  ipcMain.handle('req:actual', (_, itemId, qty, userId) => req.recordActualConsumption(itemId, qty, userId));
  ipcMain.handle('req:return', (_, itemId, qty, userId) => req.returnToStore(itemId, qty, userId));
  ipcMain.handle('costCentres:list', () => req.getCostCentres());

  // Stock
  ipcMain.handle('stock:items', (_, filters) => stock.getItems(filters));
  ipcMain.handle('stock:item', (_, id) => stock.getItemById(id));
  ipcMain.handle('stock:valuation', () => stock.getStockValuation());
  ipcMain.handle('stock:movements', (_, itemId, limit) => stock.getStockMovements(itemId, limit));
  ipcMain.handle('stock:adjust', (_, data, userId) => stock.createStockAdjustment(data, userId));
  ipcMain.handle('stock:approveAdjust', (_, id, userId) => stock.approveStockAdjustment(id, userId));
  ipcMain.handle('stock:lowStock', () => stock.getLowStockItems());
  ipcMain.handle('stock:aging', () => stock.getAgingStock());
  ipcMain.handle('stock:categories', () => stock.getCategories());
  ipcMain.handle('stock:createItem', (_, data, userId) => stock.createItem(data, userId));

  // Accounting
  ipcMain.handle('accounting:journals', (_, filters) => accounting.getJournalEntries(filters));
  ipcMain.handle('accounting:journal', (_, id) => accounting.getJournalEntryById(id));
  ipcMain.handle('accounting:consumption', (_, ccId, from, to) => accounting.getCostCentreConsumption(ccId, from, to));
  ipcMain.handle('accounting:budgetVariance', (_, month) => accounting.getBudgetVariance(month));

  // Sync & Settings
  ipcMain.handle('sync:status', () => sync.getSyncStatus());
  ipcMain.handle('sync:queue', (_, limit) => sync.getSyncQueue(limit));
  ipcMain.handle('sync:process', () => sync.processSyncQueue());
  ipcMain.handle('sync:retry', () => sync.retryFailedSync());
  ipcMain.handle('sync:settings', (_, settings) => sync.updateSyncSettings(settings));
  ipcMain.handle('settings:get', () => sync.getSettings());
  ipcMain.handle('settings:update', (_, key, value) => sync.updateSetting(key, value));

  // Export
  ipcMain.handle('export:sageCSV', (_, entryIds) => exportSvc.exportJournalToSageCSV(entryIds));
  ipcMain.handle('export:quickbooksIIF', (_, entryIds) => exportSvc.exportJournalToQuickBooksIIF(entryIds));
  ipcMain.handle('export:sageXML', (_, entryIds) => exportSvc.exportJournalToSageXML(entryIds));
  ipcMain.handle('export:save', (_, content, filename, format) => exportSvc.saveExportFile(content, filename, format));
  ipcMain.handle('export:unexported', () => exportSvc.getUnexportedJournalEntries());
  ipcMain.handle('export:openFolder', () => {
    const path = require('path');
    const { app } = require('electron');
    const exportDir = path.join(app.getPath('documents'), 'REQ PRO Exports');
    shell.openPath(exportDir);
  });

  // Reports
  ipcMain.handle('reports:dashboard', () => reports.getDashboardStats());
  ipcMain.handle('reports:grnRegister', (_, from, to) => reports.getGRNRegister(from, to));
  ipcMain.handle('reports:reqSummary', (_, from, to) => reports.getRequisitionSummary(from, to));
  ipcMain.handle('reports:variance', (_, from, to) => reports.getActualVsIssuedVariance(from, to));
  ipcMain.handle('reports:supplierPerf', () => reports.getSupplierPerformance());
  ipcMain.handle('reports:stockAging', () => reports.getStockAgingReport());
  ipcMain.handle('reports:auditTrail', (_, from, to) => reports.getAuditTrail(from, to));
  ipcMain.handle('reports:turnover', (_, months) => reports.getInventoryTurnover(months));
  ipcMain.handle('reports:budgetVariance', (_, month) => accounting.getBudgetVariance(month));
}
