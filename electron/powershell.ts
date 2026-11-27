import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/**
 * Executes a PowerShell script cleanly via UTF-16LE -EncodedCommand so
 * quoting and special characters never break or allow shell injection.
 */
export async function runPowerShell(script: string, timeoutMs = 25000): Promise<string> {
  const fullScript = `$ErrorActionPreference = 'SilentlyContinue'\n${script}`;
  const encoded = Buffer.from(fullScript, 'utf16le').toString('base64');

  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
    {
      timeout: timeoutMs,
      maxBuffer: 10 * 1024 * 1024,
      windowsHide: true
    }
  );

  return stdout.trim();
}

export async function runPowerShellJson<T>(script: string, fallback: T, timeoutMs = 25000): Promise<T> {
  const raw = await runPowerShell(script, timeoutMs);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
