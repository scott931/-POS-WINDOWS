import { app, BrowserWindow, shell } from 'electron';
import path from 'path';
import { initDatabase, closeDatabase } from './database';
import { registerIpcHandlers } from './ipc/handlers';
import { processSyncQueue } from './services/syncService';

let mainWindow: BrowserWindow | null = null;
let splashWindow: BrowserWindow | null = null;
let syncInterval: ReturnType<typeof setInterval> | null = null;

const SPLASH_MIN_DURATION = 1200;
let splashShownAt = 0;

function createSplashWindow(): void {
  splashWindow = new BrowserWindow({
    width: 460,
    height: 320,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    center: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
  splashWindow.once('ready-to-show', () => {
    splashShownAt = Date.now();
    splashWindow?.show();
  });
  splashWindow.on('closed', () => { splashWindow = null; });
}

function revealMainWindow(): void {
  const elapsed = Date.now() - splashShownAt;
  const wait = Math.max(0, SPLASH_MIN_DURATION - elapsed);
  setTimeout(() => {
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  }, wait);
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'REQ PRO - Store Requisition System',
    maximizable: true,
    minimizable: true,
    fullscreenable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  mainWindow.once('ready-to-show', () => revealMainWindow());

  mainWindow.webContents.on('before-input-event', (_event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11' && mainWindow) {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    }
  });

  if (process.env.ELECTRON_DEV === '1') {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  createSplashWindow();
  initDatabase();
  registerIpcHandlers();
  createWindow();

  syncInterval = setInterval(async () => {
    try {
      await processSyncQueue();
    } catch { /* silent */ }
  }, 60000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (syncInterval) clearInterval(syncInterval);
  closeDatabase();
  if (process.platform !== 'darwin') app.quit();
});
