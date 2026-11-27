export interface DiskInfo {
  drive: string;
  totalGB: number;
  freeGB: number;
  usedPct: number;
  isSSD: boolean;
}

export interface SystemTelemetry {
  timestamp: number;
  isAdmin: boolean;
  hostname: string;
  osName: string;
  cpuName: string;
  cpuLoadPct: number;
  ramTotalGB: number;
  ramUsedGB: number;
  ramFreeGB: number;
  ramUsedPct: number;
  committedGB: number;
  commitLimitGB: number;
  cachedMB: number;
  poolNonPagedMB: number;
  uptimeSeconds: number;
  activePowerPlan: string;
  activePowerGuid: string;
  disk: DiskInfo;
}

export type ProcessCategory = 'system' | 'bloat' | 'browser' | 'utility' | 'dev';

export interface ProcessGroupInfo {
  name: string;
  count: number;
  workingSetMB: number;
  privateMB: number;
  category: ProcessCategory;
  safeToStop: boolean;
  safeToTrim: boolean;
  description: string;
}

export interface JunkScanItem {
  id: 'user-temp' | 'win-temp' | 'wu-cache' | 'browser-cache' | 'shader-cache' | 'recycle-bin';
  label: string;
  description: string;
  sizeMB: number;
  fileCount: number;
  requiresAdmin: boolean;
  safeDefault: boolean;
}

export interface StartupEntry {
  id: string;
  name: string;
  command: string;
  hive: 'HKCU' | 'HKLM';
  enabled: boolean;
  impact: 'High' | 'Medium' | 'Low';
  safeToDisable: boolean;
  note: string;
}

export interface PowerPlanInfo {
  guid: string;
  name: string;
  isActive: boolean;
}

export interface DnsStatus {
  interfaceAlias: string;
  servers: string[];
  preset: 'isp' | 'cloudflare' | 'google' | 'quad9' | 'custom';
}

export interface TweakState {
  powerPlans: PowerPlanInfo[];
  visualFxMode: 'quality' | 'performance' | 'custom';
  gameModeEnabled: boolean;
  dns: DnsStatus;
}

export interface StoppedProcessItem {
  name: string;
  count: number;
  freedMB: number;
}

export interface TurboOptions {
  stopBloatApps: boolean;
  trimWorkingSets: boolean;
  cleanSafeTemp: boolean;
  flushDns: boolean;
  enableHighPerfPlan: boolean;
}

export interface TurboResult {
  beforeUsedGB: number;
  afterUsedGB: number;
  freedRamMB: number;
  trimmedCount: number;
  stoppedProcesses: StoppedProcessItem[];
  junkFreedMB: number;
  dnsFlushed: boolean;
  powerPlanChanged: boolean;
  durationMs: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: string;
  summary: string;
  ramFreedMB?: number;
  diskFreedMB?: number;
  status: 'success' | 'partial' | 'error';
}

export interface PulseCoreApi {
  getTelemetry: () => Promise<SystemTelemetry>;
  getProcesses: () => Promise<ProcessGroupInfo[]>;
  trimProcess: (name: string) => Promise<{ trimmed: number; freedMB: number }>;
  stopProcessGroup: (name: string) => Promise<{ stopped: number; freedMB: number }>;
  runTurboBoost: (options: TurboOptions) => Promise<TurboResult>;
  scanJunk: () => Promise<JunkScanItem[]>;
  cleanJunk: (ids: JunkScanItem['id'][]) => Promise<{ freedMB: number; deletedFiles: number; errors: string[] }>;
  getStartupItems: () => Promise<StartupEntry[]>;
  toggleStartupItem: (id: string, enable: boolean) => Promise<{ ok: boolean; message: string }>;
  getTweakState: () => Promise<TweakState>;
  setPowerPlan: (guid: string) => Promise<{ ok: boolean; message: string }>;
  setVisualFxMode: (mode: 'quality' | 'performance') => Promise<{ ok: boolean; message: string }>;
  setDnsPreset: (preset: 'isp' | 'cloudflare' | 'google' | 'quad9') => Promise<{ ok: boolean; message: string }>;
  runSsdTrim: () => Promise<{ ok: boolean; message: string }>;
  createRestorePoint: () => Promise<{ ok: boolean; message: string }>;
  relaunchAsAdmin: () => Promise<boolean>;
  getAuditHistory: () => Promise<AuditLogEntry[]>;
  clearAuditHistory: () => Promise<void>;
  setAlwaysOnTop: (pinned: boolean) => Promise<boolean>;
  windowControl: (action: 'minimize' | 'maximize' | 'close') => Promise<void>;
}
