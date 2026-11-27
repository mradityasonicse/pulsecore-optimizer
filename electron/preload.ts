import { contextBridge, ipcRenderer } from 'electron';
import type { JunkScanItem, PulseCoreApi, TurboOptions } from '../shared/types';

const api: PulseCoreApi = {
  getTelemetry: () => ipcRenderer.invoke('pulse:telemetry'),
  getProcesses: () => ipcRenderer.invoke('pulse:processes'),
  trimProcess: (name: string) => ipcRenderer.invoke('pulse:trim-process', name),
  stopProcessGroup: (name: string) => ipcRenderer.invoke('pulse:stop-process', name),
  runTurboBoost: (options: TurboOptions) => ipcRenderer.invoke('pulse:turbo', options),
  scanJunk: () => ipcRenderer.invoke('pulse:scan-junk'),
  cleanJunk: (ids: JunkScanItem['id'][]) => ipcRenderer.invoke('pulse:clean-junk', ids),
  getStartupItems: () => ipcRenderer.invoke('pulse:startup-list'),
  toggleStartupItem: (id: string, enable: boolean) => ipcRenderer.invoke('pulse:startup-toggle', id, enable),
  getTweakState: () => ipcRenderer.invoke('pulse:tweaks-state'),
  setPowerPlan: (guid: string) => ipcRenderer.invoke('pulse:set-power-plan', guid),
  setVisualFxMode: (mode: 'quality' | 'performance') => ipcRenderer.invoke('pulse:set-visual-fx', mode),
  setDnsPreset: (preset: 'isp' | 'cloudflare' | 'google' | 'quad9') => ipcRenderer.invoke('pulse:set-dns', preset),
  runSsdTrim: () => ipcRenderer.invoke('pulse:ssd-trim'),
  createRestorePoint: () => ipcRenderer.invoke('pulse:restore-point'),
  relaunchAsAdmin: () => ipcRenderer.invoke('pulse:relaunch-admin'),
  getAuditHistory: () => ipcRenderer.invoke('pulse:audit-history'),
  clearAuditHistory: () => ipcRenderer.invoke('pulse:audit-clear'),
  setAlwaysOnTop: (pinned: boolean) => ipcRenderer.invoke('pulse:always-on-top', pinned),
  windowControl: (action: 'minimize' | 'maximize' | 'close') => ipcRenderer.invoke('pulse:window', action)
};

contextBridge.exposeInMainWorld('pulseCore', api);
