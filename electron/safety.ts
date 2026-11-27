import type { ProcessCategory } from '../shared/types';

/**
 * Critical Windows, security, display, and runtime processes that PulseCore
 * must NEVER terminate or alter.
 */
export const CRITICAL_PROCESS_ALLOWLIST = new Set<string>([
  'system',
  'idle',
  'registry',
  'memory compression',
  'secure system',
  'smss',
  'csrss',
  'wininit',
  'services',
  'lsass',
  'winlogon',
  'fontdrvhost',
  'dwm',
  'sihost',
  'ctfmon',
  'explorer',
  'shellexperiencehost',
  'startmenuexperiencehost',
  'textinputhost',
  'runtimebroker',
  'taskhostw',
  'dllhost',
  'conhost',
  'svchost',
  'wmiprvse',
  'audiodg',
  'spoolsv',
  'securityhealthservice',
  'securityhealthsystray',
  'msmpeng',
  'nissrv',
  'nvdisplay.container',
  'nvcontainer',
  'rtkauduservice64',
  'pulsecore',
  'pulsecore optimizer',
  'electron',
  'powershell',
  'pwsh',
  'cmd',
  'windowsterminal',
  'agy',
  'code',
  'cursor',
  'node'
]);

/**
 * Known idle background bloatware / telemetry / auto-launcher processes
 * that can be safely closed without harming user documents or data.
 */
export const KNOWN_BLOAT_PROCESSES: Record<string, string> = {
  'copilotapp': 'Microsoft Copilot background host',
  'copilotapphost': 'Microsoft Copilot UI host',
  'widgetboard': 'Windows Widgets background board',
  'microsoftstartfeedprovider': 'Windows news/start feed provider',
  'crossdeviceresume': 'Cross-device resume background service',
  'nvidia overlay': 'NVIDIA In-Game Overlay CEF renderer',
  'overlayhelper': 'Overlay helper process',
  'adskaccesscore': 'Autodesk Access background updater',
  'adskaccessuihost': 'Autodesk Access UI host',
  'adskaccessservice': 'Autodesk Access updater service',
  'revitaccelerator': 'Autodesk Revit Personal Accelerator',
  'genuineservice': 'Autodesk Genuine background service',
  'omencommandcenterbackground': 'HP OMEN Gaming Hub background',
  'lightstudio-background': 'HP OMEN Light Studio background',
  'lightstudiohelper': 'HP OMEN Light Studio helper',
  'omeninstallmonitor': 'HP OMEN install monitor',
  'omenkeyboardremaplauncher': 'HP OMEN keyboard remap launcher',
  'desktopextension': 'HP myHP background extension',
  'hpsystemeventutilitybackground': 'HP System Event Utility background',
  'hpsystemeventutilityhost': 'HP System Event Utility host',
  'hpmedianetwork': 'HP Media Network background service',
  'datacollectionagentcontroller': 'Epson telemetry collection agent',
  'mep': 'MyEpson Portal background agent',
  'fdm': 'Free Download Manager idle tray',
  'adobeipcbroker': 'Adobe Creative Cloud IPC broker',
  'ccxprocess': 'Adobe Creative Cloud XProcess',
  'armsvc': 'Adobe Acrobat Update Service'
};

export const BROWSER_PROCESSES = new Set<string>([
  'chrome',
  'msedge',
  'msedgewebview2',
  'firefox',
  'brave',
  'opera'
]);

export const DEV_PROCESSES = new Set<string>([
  'node',
  'bun',
  'python',
  'agy',
  'code',
  'cursor',
  'docker',
  'wsl',
  'vmmem',
  'windowsterminal',
  'powershell',
  'pwsh'
]);

export function classifyProcess(rawName: string): {
  category: ProcessCategory;
  safeToStop: boolean;
  safeToTrim: boolean;
  description: string;
} {
  const key = rawName.trim().toLowerCase();

  if (KNOWN_BLOAT_PROCESSES[key]) {
    return {
      category: 'bloat',
      safeToStop: true,
      safeToTrim: true,
      description: KNOWN_BLOAT_PROCESSES[key]
    };
  }

  if (CRITICAL_PROCESS_ALLOWLIST.has(key)) {
    const isTrimBlocked = [
      'system',
      'idle',
      'registry',
      'memory compression',
      'secure system',
      'smss',
      'csrss',
      'wininit',
      'services',
      'lsass',
      'msmpeng',
      'nissrv'
    ].includes(key);

    if (DEV_PROCESSES.has(key)) {
      return {
        category: 'dev',
        safeToStop: false,
        safeToTrim: true,
        description: 'Developer runtime / active workspace tool (protected)'
      };
    }

    return {
      category: 'system',
      safeToStop: false,
      safeToTrim: !isTrimBlocked,
      description: 'Core Windows / hardware / protected process'
    };
  }

  if (BROWSER_PROCESSES.has(key)) {
    return {
      category: 'browser',
      safeToStop: true,
      safeToTrim: true,
      description: 'Web browser or WebView2 host'
    };
  }

  if (DEV_PROCESSES.has(key)) {
    return {
      category: 'dev',
      safeToStop: false,
      safeToTrim: true,
      description: 'Developer runtime / terminal tool'
    };
  }

  return {
    category: 'utility',
    safeToStop: true,
    safeToTrim: true,
    description: 'User application or background utility'
  };
}

/**
 * Validates a process name before passing to PowerShell to prevent injection.
 */
export function sanitizeProcessName(name: string): string {
  const cleaned = name.trim();
  if (!cleaned || !/^[a-zA-Z0-9._\-\s]+$/.test(cleaned)) {
    throw new Error(`Invalid process name: "${name}"`);
  }
  return cleaned;
}

/**
 * Validates a Windows power plan GUID strictly.
 */
export function sanitizeGuid(guid: string): string {
  const cleaned = guid.trim();
  if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(cleaned)) {
    throw new Error(`Invalid GUID: "${guid}"`);
  }
  return cleaned;
}
