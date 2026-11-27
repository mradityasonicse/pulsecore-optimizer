import path from 'node:path';
import { app, BrowserWindow, ipcMain } from 'electron';
import type { JunkScanItem, TurboOptions } from '../shared/types';
import {
  appendAuditEntry,
  cleanJunkCategories,
  clearAuditHistory,
  createRestorePoint,
  getProcessGroups,
  getStartupEntries,
  getSystemTelemetry,
  getTweakState,
  loadAuditHistory,
  relaunchElevated,
  runSsdTrim,
  runTurboBoost,
  scanJunkCategories,
  setDnsPreset,
  setPowerPlan,
  setVisualFxMode,
  stopProcessGroup,
  toggleStartupEntry,
  trimProcessGroup
} from './optimizer';

let mainWindow: BrowserWindow | null = null;

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 1020,
    minHeight: 680,
    frame: false,
    backgroundColor: '#090B0E',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    const indexPath = path.join(__dirname, '../../dist/index.html');
    void mainWindow.loadFile(indexPath);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('pulse:telemetry', () => getSystemTelemetry());
  ipcMain.handle('pulse:processes', () => getProcessGroups());
  ipcMain.handle('pulse:trim-process', (_e, name: string) => trimProcessGroup(name));
  ipcMain.handle('pulse:stop-process', (_e, name: string) => stopProcessGroup(name));
  ipcMain.handle('pulse:turbo', (_e, options: TurboOptions) => runTurboBoost(options));
  ipcMain.handle('pulse:scan-junk', () => scanJunkCategories());
  ipcMain.handle('pulse:clean-junk', (_e, ids: JunkScanItem['id'][]) => cleanJunkCategories(ids));
  ipcMain.handle('pulse:startup-list', () => getStartupEntries());
  ipcMain.handle('pulse:startup-toggle', (_e, id: string, enable: boolean) => toggleStartupEntry(id, enable));
  ipcMain.handle('pulse:tweaks-state', () => getTweakState());
  ipcMain.handle('pulse:set-power-plan', (_e, guid: string) => setPowerPlan(guid));
  ipcMain.handle('pulse:set-visual-fx', (_e, mode: 'quality' | 'performance') => setVisualFxMode(mode));
  ipcMain.handle('pulse:set-dns', (_e, preset: 'isp' | 'cloudflare' | 'google' | 'quad9') => setDnsPreset(preset));
  ipcMain.handle('pulse:ssd-trim', () => runSsdTrim());
  ipcMain.handle('pulse:restore-point', () => createRestorePoint());
  ipcMain.handle('pulse:relaunch-admin', async () => {
    const ok = await relaunchElevated(process.execPath, app.isPackaged ? [] : [app.getAppPath()]);
    if (ok) {
      appendAuditEntry({
        action: 'Elevate Privileges',
        summary: 'Relaunched PulseCore Optimizer as Administrator',
        status: 'success'
      });
      app.quit();
    }
    return ok;
  });
  ipcMain.handle('pulse:audit-history', () => loadAuditHistory());
  ipcMain.handle('pulse:audit-clear', () => clearAuditHistory());
  ipcMain.handle('pulse:always-on-top', (_e, pinned: boolean) => {
    if (!mainWindow) return false;
    mainWindow.setAlwaysOnTop(Boolean(pinned), 'floating');
    return mainWindow.isAlwaysOnTop();
  });
  ipcMain.handle('pulse:window', (_e, action: 'minimize' | 'maximize' | 'close') => {
    if (!mainWindow) return;
    if (action === 'minimize') mainWindow.minimize();
    else if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    } else if (action === 'close') {
      mainWindow.close();
    }
  });
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
