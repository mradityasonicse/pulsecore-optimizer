import { describe, expect, it } from 'vitest';
import {
  classifyProcess,
  CRITICAL_PROCESS_ALLOWLIST,
  sanitizeGuid,
  sanitizeProcessName
} from '../electron/safety';

describe('PulseCore Safety & Classification Engine', () => {
  it('protects all critical Windows, security, and IDE processes from termination', () => {
    const protectedSamples = [
      'System',
      'svchost',
      'dwm',
      'explorer',
      'MsMpEng',
      'lsass',
      'NVDisplay.Container',
      'PulseCore',
      'agy',
      'node',
      'powershell'
    ];
    for (const name of protectedSamples) {
      const res = classifyProcess(name);
      expect(res.safeToStop).toBe(false);
    }
    expect(CRITICAL_PROCESS_ALLOWLIST.has('svchost')).toBe(true);
  });

  it('correctly identifies known idle bloatware as safe to stop and trim', () => {
    const bloatSamples = [
      'copilotapp',
      'NVIDIA Overlay',
      'AdskAccessUIHost',
      'OmenCommandCenterBackground',
      'WidgetBoard'
    ];
    for (const name of bloatSamples) {
      const res = classifyProcess(name);
      expect(res.category).toBe('bloat');
      expect(res.safeToStop).toBe(true);
      expect(res.safeToTrim).toBe(true);
    }
  });

  it('classifies browsers and user utilities safely', () => {
    expect(classifyProcess('chrome').category).toBe('browser');
    expect(classifyProcess('msedgewebview2').category).toBe('browser');
    expect(classifyProcess('Spotify').category).toBe('utility');
  });

  it('sanitizes process names and blocks command injection payloads', () => {
    expect(sanitizeProcessName('NVIDIA Overlay')).toBe('NVIDIA Overlay');
    expect(sanitizeProcessName('AdskAccessUIHost.exe')).toBe('AdskAccessUIHost.exe');
    expect(() => sanitizeProcessName('chrome; Remove-Item C:\\ -Recurse')).toThrow();
    expect(() => sanitizeProcessName('node`whoami`')).toThrow();
    expect(() => sanitizeProcessName('')).toThrow();
  });

  it('validates Windows Power Plan GUIDs strictly', () => {
    expect(sanitizeGuid('8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c')).toBe(
      '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c'
    );
    expect(() => sanitizeGuid('8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c; calc.exe')).toThrow();
    expect(() => sanitizeGuid('not-a-guid')).toThrow();
  });
});
