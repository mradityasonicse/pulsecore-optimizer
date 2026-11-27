import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { app } from 'electron';
import type {
  AuditLogEntry,
  JunkScanItem,
  ProcessGroupInfo,
  StartupEntry,
  SystemTelemetry,
  TurboOptions,
  TurboResult,
  TweakState
} from '../shared/types';
import { classifyProcess, KNOWN_BLOAT_PROCESSES, sanitizeGuid, sanitizeProcessName } from './safety';
import { runPowerShell, runPowerShellJson } from './powershell';

const BLOAT_NAMES_ARRAY = Object.keys(KNOWN_BLOAT_PROCESSES);

function getHistoryFilePath(): string {
  const dir = path.join(app.getPath('userData'), 'PulseCoreData');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'audit-history.json');
}

export function loadAuditHistory(): AuditLogEntry[] {
  try {
    const file = getHistoryFilePath();
    if (!fs.existsSync(file)) return [];
    const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendAuditEntry(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
  const full: AuditLogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry
  };
  const current = loadAuditHistory();
  const next = [full, ...current].slice(0, 100);
  try {
    fs.writeFileSync(getHistoryFilePath(), JSON.stringify(next, null, 2), 'utf-8');
  } catch {
    // Non-fatal if history cannot be persisted
  }
  return full;
}

export function clearAuditHistory(): void {
  try {
    const file = getHistoryFilePath();
    if (fs.existsSync(file)) fs.writeFileSync(file, '[]', 'utf-8');
  } catch {
    // ignore
  }
}

export async function getSystemTelemetry(): Promise<SystemTelemetry> {
  const script = `
    $isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    $os = Get-CimInstance Win32_OperatingSystem
    $cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
    $mem = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
    $disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"
    $physDisk = Get-PhysicalDisk | Select-Object -First 1
    $schemeLine = (powercfg /getactivescheme) 2>$null
    $guid = ''
    $planName = 'Balanced'
    if ($schemeLine -match '([0-9a-fA-F\-]{36})\s+\((.+)\)') {
      $guid = $matches[1]
      $planName = $matches[2]
    }
    $totalGB = [math]::Round($os.TotalVisibleMemorySize / 1MB, 2)
    $freeGB = [math]::Round($os.FreePhysicalMemory / 1MB, 2)
    $usedGB = [math]::Round($totalGB - $freeGB, 2)
    $usedPct = if ($totalGB -gt 0) { [math]::Round(($usedGB / $totalGB) * 100, 1) } else { 0 }
    $uptime = [int]((Get-Date) - $os.LastBootUpTime).TotalSeconds
    $dTotal = if ($disk.Size) { [math]::Round($disk.Size / 1GB, 1) } else { 0 }
    $dFree = if ($disk.FreeSpace) { [math]::Round($disk.FreeSpace / 1GB, 1) } else { 0 }
    $dPct = if ($dTotal -gt 0) { [math]::Round((($dTotal - $dFree) / $dTotal) * 100, 1) } else { 0 }
    [PSCustomObject]@{
      timestamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
      isAdmin = $isAdmin
      hostname = $env:COMPUTERNAME
      osName = ($os.Caption -replace 'Microsoft ', '').Trim()
      cpuName = ($cpu.Name -replace '\s+', ' ').Trim()
      cpuLoadPct = if ($null -ne $cpu.LoadPercentage) { [int]$cpu.LoadPercentage } else { 0 }
      ramTotalGB = $totalGB
      ramUsedGB = $usedGB
      ramFreeGB = $freeGB
      ramUsedPct = $usedPct
      committedGB = [math]::Round($mem.CommittedBytes / 1GB, 2)
      commitLimitGB = [math]::Round($mem.CommitLimit / 1GB, 2)
      cachedMB = [math]::Round($mem.CacheBytes / 1MB, 0)
      poolNonPagedMB = [math]::Round($mem.PoolNonpagedBytes / 1MB, 0)
      uptimeSeconds = $uptime
      activePowerPlan = $planName
      activePowerGuid = $guid
      disk = @{
        drive = 'C:'
        totalGB = $dTotal
        freeGB = $dFree
        usedPct = $dPct
        isSSD = ($physDisk.MediaType -eq 'SSD')
      }
    } | ConvertTo-Json -Compress -Depth 4
  `;

  return runPowerShellJson<SystemTelemetry>(script, {
    timestamp: Date.now(),
    isAdmin: false,
    hostname: os.hostname(),
    osName: 'Windows',
    cpuName: os.cpus()[0]?.model ?? 'CPU',
    cpuLoadPct: 0,
    ramTotalGB: Math.round((os.totalmem() / 1024 ** 3) * 100) / 100,
    ramUsedGB: Math.round(((os.totalmem() - os.freemem()) / 1024 ** 3) * 100) / 100,
    ramFreeGB: Math.round((os.freemem() / 1024 ** 3) * 100) / 100,
    ramUsedPct: Math.round(((os.totalmem() - os.freemem()) / os.totalmem()) * 1000) / 10,
    committedGB: 0,
    commitLimitGB: 0,
    cachedMB: 0,
    poolNonPagedMB: 0,
    uptimeSeconds: Math.floor(os.uptime()),
    activePowerPlan: 'Unknown',
    activePowerGuid: '',
    disk: { drive: 'C:', totalGB: 0, freeGB: 0, usedPct: 0, isSSD: true }
  });
}

export async function getProcessGroups(): Promise<ProcessGroupInfo[]> {
  const script = `
    $list = Get-Process | Group-Object ProcessName | ForEach-Object {
      [PSCustomObject]@{
        name = $_.Name
        count = $_.Count
        workingSetMB = [math]::Round(($_.Group | Measure-Object WorkingSet64 -Sum).Sum / 1MB, 1)
        privateMB = [math]::Round(($_.Group | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB, 1)
      }
    } | Sort-Object workingSetMB -Descending | Select-Object -First 45
    ConvertTo-Json -InputObject @($list) -Compress
  `;

  const raw = await runPowerShellJson<Array<{ name: string; count: number; workingSetMB: number; privateMB: number }>>(
    script,
    []
  );

  return raw.map((item) => {
    const meta = classifyProcess(item.name);
    return {
      ...item,
      ...meta
    };
  });
}

export async function trimProcessGroup(name: string): Promise<{ trimmed: number; freedMB: number }> {
  const safeName = sanitizeProcessName(name);
  const meta = classifyProcess(safeName);
  if (!meta.safeToTrim) {
    throw new Error(`Process "${safeName}" is protected and cannot be trimmed.`);
  }

  const escaped = safeName.replace(/'/g, "''");
  const script = `
    Add-Type -TypeDefinition @"
    using System;
    using System.Runtime.InteropServices;
    public class PsMem {
      [DllImport("psapi.dll")]
      public static extern bool EmptyWorkingSet(IntPtr hProcess);
    }
"@
    $procs = Get-Process -Name '${escaped}' -ErrorAction SilentlyContinue
    $before = ($procs | Measure-Object WorkingSet64 -Sum).Sum
    $cnt = 0
    foreach ($p in $procs) {
      try { if ([PsMem]::EmptyWorkingSet($p.Handle)) { $cnt++ } } catch {}
    }
    Start-Sleep -Milliseconds 350
    $after = (Get-Process -Name '${escaped}' -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum
    $freed = [math]::Max(0, [math]::Round(($before - $after) / 1MB, 1))
    [PSCustomObject]@{ trimmed = $cnt; freedMB = $freed } | ConvertTo-Json -Compress
  `;

  const res = await runPowerShellJson<{ trimmed: number; freedMB: number }>(script, { trimmed: 0, freedMB: 0 });
  appendAuditEntry({
    action: 'Trim Working Set',
    summary: `Trimmed ${safeName} (${res.trimmed} instance(s))`,
    ramFreedMB: res.freedMB,
    status: 'success'
  });
  return res;
}

export async function stopProcessGroup(name: string): Promise<{ stopped: number; freedMB: number }> {
  const safeName = sanitizeProcessName(name);
  const meta = classifyProcess(safeName);
  if (!meta.safeToStop) {
    throw new Error(`Process "${safeName}" is protected and cannot be stopped.`);
  }

  const escaped = safeName.replace(/'/g, "''");
  const script = `
    $procs = Get-Process -Name '${escaped}' -ErrorAction SilentlyContinue
    $cnt = ($procs | Measure-Object).Count
    $mb = [math]::Round(($procs | Measure-Object WorkingSet64 -Sum).Sum / 1MB, 1)
    if ($cnt -gt 0) {
      $procs | Stop-Process -Force -ErrorAction SilentlyContinue
    }
    [PSCustomObject]@{ stopped = $cnt; freedMB = $mb } | ConvertTo-Json -Compress
  `;

  const res = await runPowerShellJson<{ stopped: number; freedMB: number }>(script, { stopped: 0, freedMB: 0 });
  appendAuditEntry({
    action: 'Stop Background App',
    summary: `Stopped ${safeName} (${res.stopped} process(es))`,
    ramFreedMB: res.freedMB,
    status: res.stopped > 0 ? 'success' : 'partial'
  });
  return res;
}

export async function scanJunkCategories(): Promise<JunkScanItem[]> {
  const script = `
    function Measure-FolderSafe($path) {
      if (-not $path -or -not (Test-Path $path)) { return @{ bytes = 0; count = 0 } }
      $files = Get-ChildItem -Path $path -Recurse -Force -File -ErrorAction SilentlyContinue
      $sum = ($files | Measure-Object -Property Length -Sum).Sum
      $cnt = ($files | Measure-Object).Count
      return @{ bytes = [double]($sum + 0); count = [int]$cnt }
    }

    $uTemp = Measure-FolderSafe $env:TEMP
    $wTemp = Measure-FolderSafe "$env:SystemRoot\\Temp"
    $wuCache = Measure-FolderSafe "$env:SystemRoot\\SoftwareDistribution\\Download"
    $shader = Measure-FolderSafe "$env:LOCALAPPDATA\\D3DSCache"
    $nvShader = Measure-FolderSafe "$env:LOCALAPPDATA\\NVIDIA\\DXCache"

    $browserBytes = 0; $browserCount = 0
    $bPaths = @(
      "$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Default\\Cache",
      "$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Default\\Code Cache",
      "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\Default\\Cache",
      "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\Default\\Code Cache"
    )
    foreach ($bp in $bPaths) {
      $m = Measure-FolderSafe $bp
      $browserBytes += $m.bytes
      $browserCount += $m.count
    }

    $rbBytes = 0; $rbCount = 0
    try {
      $shell = New-Object -ComObject Shell.Application
      $rb = $shell.NameSpace(0x0a)
      if ($rb) {
        foreach ($item in $rb.Items()) {
          $rbCount++
          $rbBytes += [double]$item.Size
        }
      }
    } catch {}

    $items = @(
      @{ id='user-temp'; label='User Temp Files'; description='%TEMP% temporary installer and app leftovers'; sizeMB=[math]::Round($uTemp.bytes/1MB,1); fileCount=$uTemp.count; requiresAdmin=$false; safeDefault=$true },
      @{ id='browser-cache'; label='Browser Caches (Chrome & Edge)'; description='Cached images & scripts only (keeps logins, history & bookmarks)'; sizeMB=[math]::Round($browserBytes/1MB,1); fileCount=$browserCount; requiresAdmin=$false; safeDefault=$true },
      @{ id='shader-cache'; label='DirectX & GPU Shader Cache'; description='Stale compiled shaders in D3DSCache / NVIDIA DXCache'; sizeMB=[math]::Round(($shader.bytes + $nvShader.bytes)/1MB,1); fileCount=($shader.count + $nvShader.count); requiresAdmin=$false; safeDefault=$false },
      @{ id='win-temp'; label='Windows System Temp'; description='C:\\Windows\\Temp leftover setup files'; sizeMB=[math]::Round($wTemp.bytes/1MB,1); fileCount=$wTemp.count; requiresAdmin=$true; safeDefault=$true },
      @{ id='wu-cache'; label='Windows Update Download Cache'; description='Old Windows Update packages in SoftwareDistribution\\Download'; sizeMB=[math]::Round($wuCache.bytes/1MB,1); fileCount=$wuCache.count; requiresAdmin=$true; safeDefault=$false },
      @{ id='recycle-bin'; label='Recycle Bin'; description='Already deleted files waiting in Recycle Bin'; sizeMB=[math]::Round($rbBytes/1MB,1); fileCount=$rbCount; requiresAdmin=$false; safeDefault=$false }
    )
    ConvertTo-Json -InputObject $items -Compress
  `;

  return runPowerShellJson<JunkScanItem[]>(script, [], 45000);
}

export async function cleanJunkCategories(
  ids: JunkScanItem['id'][]
): Promise<{ freedMB: number; deletedFiles: number; errors: string[] }> {
  const validIds = new Set<JunkScanItem['id']>([
    'user-temp',
    'win-temp',
    'wu-cache',
    'browser-cache',
    'shader-cache',
    'recycle-bin'
  ]);
  const filtered = ids.filter((id) => validIds.has(id));
  if (filtered.length === 0) return { freedMB: 0, deletedFiles: 0, errors: [] };

  const idList = filtered.map((x) => `'${x}'`).join(',');
  const script = `
    $selected = @(${idList})
    $freedBytes = [double]0
    $deleted = 0
    $errors = @()

    function Clean-FolderSafe($path) {
      if (-not $path -or -not (Test-Path $path)) { return }
      $files = Get-ChildItem -Path $path -Recurse -Force -File -ErrorAction SilentlyContinue
      foreach ($f in $files) {
        try {
          $len = $f.Length
          Remove-Item -LiteralPath $f.FullName -Force -ErrorAction Stop
          $script:freedBytes += $len
          $script:deleted++
        } catch {}
      }
      Get-ChildItem -Path $path -Recurse -Force -Directory -ErrorAction SilentlyContinue |
        Sort-Object { $_.FullName.Length } -Descending |
        ForEach-Object {
          try {
            if ((Get-ChildItem -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue | Measure-Object).Count -eq 0) {
              Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
            }
          } catch {}
        }
    }

    if ($selected -contains 'user-temp') { Clean-FolderSafe $env:TEMP }
    if ($selected -contains 'browser-cache') {
      Clean-FolderSafe "$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Default\\Cache"
      Clean-FolderSafe "$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Default\\Code Cache"
      Clean-FolderSafe "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\Default\\Cache"
      Clean-FolderSafe "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\Default\\Code Cache"
    }
    if ($selected -contains 'shader-cache') {
      Clean-FolderSafe "$env:LOCALAPPDATA\\D3DSCache"
      Clean-FolderSafe "$env:LOCALAPPDATA\\NVIDIA\\DXCache"
    }
    if ($selected -contains 'win-temp') { Clean-FolderSafe "$env:SystemRoot\\Temp" }
    if ($selected -contains 'wu-cache') { Clean-FolderSafe "$env:SystemRoot\\SoftwareDistribution\\Download" }
    if ($selected -contains 'recycle-bin') {
      try {
        Clear-RecycleBin -Force -ErrorAction Stop
      } catch {
        $errors += "Recycle Bin: $($_.Exception.Message)"
      }
    }

    [PSCustomObject]@{
      freedMB = [math]::Round($freedBytes / 1MB, 1)
      deletedFiles = $deleted
      errors = @($errors)
    } | ConvertTo-Json -Compress
  `;

  const result = await runPowerShellJson<{ freedMB: number; deletedFiles: number; errors: string[] }>(
    script,
    { freedMB: 0, deletedFiles: 0, errors: [] },
    60000
  );

  appendAuditEntry({
    action: 'Disk Junk Cleanup',
    summary: `Cleaned ${filtered.join(', ')} (${result.deletedFiles} files)`,
    diskFreedMB: result.freedMB,
    status: result.errors.length > 0 ? 'partial' : 'success'
  });

  return result;
}

export async function runTurboBoost(options: TurboOptions): Promise<TurboResult> {
  const start = Date.now();
  const bloatQuoted = BLOAT_NAMES_ARRAY.map((n) => `'${n.replace(/'/g, "''")}'`).join(',');

  const script = `
    $beforeOS = Get-CimInstance Win32_OperatingSystem
    $beforeTotal = $beforeOS.TotalVisibleMemorySize / 1MB
    $beforeFree = $beforeOS.FreePhysicalMemory / 1MB
    $beforeUsed = [math]::Round($beforeTotal - $beforeFree, 2)

    $stopped = @()
    if (${options.stopBloatApps ? '$true' : '$false'}) {
      $targets = @(${bloatQuoted})
      foreach ($t in $targets) {
        $procs = Get-Process -Name $t -ErrorAction SilentlyContinue
        if ($procs) {
          $mb = [math]::Round(($procs | Measure-Object WorkingSet64 -Sum).Sum / 1MB, 1)
          $cnt = ($procs | Measure-Object).Count
          $procs | Stop-Process -Force -ErrorAction SilentlyContinue
          $stopped += [PSCustomObject]@{ name = $t; count = $cnt; freedMB = $mb }
        }
      }
    }

    $trimmed = 0
    if (${options.trimWorkingSets ? '$true' : '$false'}) {
      Add-Type -TypeDefinition @"
      using System;
      using System.Runtime.InteropServices;
      public class TurboMem {
        [DllImport("psapi.dll")]
        public static extern bool EmptyWorkingSet(IntPtr hProcess);
      }
"@
      $skip = @('System','Idle','Registry','Memory Compression','Secure System','smss','csrss','wininit','services','lsass','MsMpEng','NisSrv')
      Get-Process | Where-Object { $_.ProcessName -notin $skip } | ForEach-Object {
        try { if ([TurboMem]::EmptyWorkingSet($_.Handle)) { $trimmed++ } } catch {}
      }
    }

    $junkBytes = [double]0
    if (${options.cleanSafeTemp ? '$true' : '$false'}) {
      Get-ChildItem -Path $env:TEMP -Recurse -Force -File -ErrorAction SilentlyContinue | ForEach-Object {
        try {
          $len = $_.Length
          Remove-Item -LiteralPath $_.FullName -Force -ErrorAction Stop
          $junkBytes += $len
        } catch {}
      }
    }

    $dnsOk = $false
    if (${options.flushDns ? '$true' : '$false'}) {
      try { Clear-DnsClientCache -ErrorAction Stop; $dnsOk = $true } catch {
        ipconfig /flushdns | Out-Null
        $dnsOk = $true
      }
    }

    $planChanged = $false
    if (${options.enableHighPerfPlan ? '$true' : '$false'}) {
      $schemes = powercfg /list
      $high = $schemes | Select-String -Pattern '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c'
      if ($high) {
        powercfg /setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c | Out-Null
        $planChanged = ($LASTEXITCODE -eq 0)
      }
    }

    Start-Sleep -Milliseconds 900
    $afterOS = Get-CimInstance Win32_OperatingSystem
    $afterTotal = $afterOS.TotalVisibleMemorySize / 1MB
    $afterFree = $afterOS.FreePhysicalMemory / 1MB
    $afterUsed = [math]::Round($afterTotal - $afterFree, 2)
    $freedMB = [math]::Max(0, [math]::Round(($beforeUsed - $afterUsed) * 1024, 1))

    [PSCustomObject]@{
      beforeUsedGB = $beforeUsed
      afterUsedGB = $afterUsed
      freedRamMB = $freedMB
      trimmedCount = $trimmed
      stoppedProcesses = @($stopped)
      junkFreedMB = [math]::Round($junkBytes / 1MB, 1)
      dnsFlushed = $dnsOk
      powerPlanChanged = $planChanged
    } | ConvertTo-Json -Compress -Depth 4
  `;

  const res = await runPowerShellJson<Omit<TurboResult, 'durationMs'>>(
    script,
    {
      beforeUsedGB: 0,
      afterUsedGB: 0,
      freedRamMB: 0,
      trimmedCount: 0,
      stoppedProcesses: [],
      junkFreedMB: 0,
      dnsFlushed: false,
      powerPlanChanged: false
    },
    45000
  );

  const full: TurboResult = { ...res, durationMs: Date.now() - start };
  appendAuditEntry({
    action: '1-Click Turbo Boost',
    summary: `Freed ${full.freedRamMB} MB RAM, stopped ${full.stoppedProcesses.length} bloat group(s), trimmed ${full.trimmedCount} processes, cleaned ${full.junkFreedMB} MB temp`,
    ramFreedMB: full.freedRamMB,
    diskFreedMB: full.junkFreedMB,
    status: 'success'
  });

  return full;
}

export async function getStartupEntries(): Promise<StartupEntry[]> {
  const script = `
    $items = @()
    $runPaths = @(
      @{ hive = 'HKCU'; run = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'; disabled = 'HKCU:\\Software\\PulseCore\\DisabledStartup\\HKCU'; approved = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run' },
      @{ hive = 'HKLM'; run = 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'; disabled = 'HKCU:\\Software\\PulseCore\\DisabledStartup\\HKLM'; approved = 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run' }
    )

    foreach ($rp in $runPaths) {
      if (Test-Path $rp.run) {
        $props = Get-ItemProperty $rp.run
        $appProps = if (Test-Path $rp.approved) { Get-ItemProperty $rp.approved } else { $null }
        foreach ($p in $props.PSObject.Properties) {
          if ($p.Name -in @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider')) { continue }
          $enabled = $true
          if ($appProps -and $appProps.PSObject.Properties[$p.Name]) {
            $bytes = $appProps.($p.Name)
            if ($bytes -is [byte[]] -and $bytes.Length -ge 1 -and $bytes[0] -eq 3) { $enabled = $false }
          }
          $items += [PSCustomObject]@{
            id = "$($rp.hive)::$($p.Name)"
            name = $p.Name
            command = [string]$p.Value
            hive = $rp.hive
            enabled = $enabled
          }
        }
      }
      if (Test-Path $rp.disabled) {
        $dProps = Get-ItemProperty $rp.disabled
        foreach ($p in $dProps.PSObject.Properties) {
          if ($p.Name -in @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider')) { continue }
          $items += [PSCustomObject]@{
            id = "$($rp.hive)::$($p.Name)"
            name = $p.Name
            command = [string]$p.Value
            hive = $rp.hive
            enabled = $false
          }
        }
      }
    }
    ConvertTo-Json -InputObject @($items) -Compress
  `;

  const raw = await runPowerShellJson<Array<{ id: string; name: string; command: string; hive: 'HKCU' | 'HKLM'; enabled: boolean }>>(
    script,
    []
  );

  return raw.map((item) => {
    const low = `${item.name} ${item.command}`.toLowerCase();
    const isEssential = low.includes('securityhealth') || low.includes('rtkaud') || low.includes('realtek');
    const isHeavy =
      low.includes('chrome') ||
      low.includes('edge') ||
      low.includes('onedrive') ||
      low.includes('autodesk') ||
      low.includes('revit') ||
      low.includes('fdm') ||
      low.includes('teams') ||
      low.includes('discord');

    return {
      ...item,
      impact: isHeavy ? 'High' : isEssential ? 'Low' : 'Medium',
      safeToDisable: !isEssential,
      note: isEssential
        ? 'Security / Audio system utility (recommended ON)'
        : isHeavy
        ? 'Heavy background auto-launcher (safe to disable)'
        : 'Optional startup app'
    };
  });
}

export async function toggleStartupEntry(
  id: string,
  enable: boolean
): Promise<{ ok: boolean; message: string }> {
  const [hive, ...rest] = id.split('::');
  const name = rest.join('::');
  if ((hive !== 'HKCU' && hive !== 'HKLM') || !name || name.length > 200) {
    return { ok: false, message: 'Invalid startup entry identifier.' };
  }

  const safeName = name.replace(/'/g, "''");
  const script = `
    $name = '${safeName}'
    $hive = '${hive}'
    $runPath = "${hive}:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run"
    $approvedPath = "${hive}:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run"
    $backupPath = "HKCU:\\Software\\PulseCore\\DisabledStartup\\$hive"

    try {
      if ($hive -eq 'HKCU') {
        if (${enable ? '$true' : '$false'}) {
          if (Test-Path $backupPath) {
            $val = (Get-ItemProperty $backupPath -Name $name -ErrorAction SilentlyContinue).$name
            if ($val) {
              Set-ItemProperty -Path $runPath -Name $name -Value $val -Force
              Remove-ItemProperty -Path $backupPath -Name $name -ErrorAction SilentlyContinue
            }
          }
          if (Test-Path $approvedPath) {
            $b = [byte[]](2,0,0,0,0,0,0,0,0,0,0,0)
            Set-ItemProperty -Path $approvedPath -Name $name -Value $b -Type Binary -ErrorAction SilentlyContinue
          }
          [PSCustomObject]@{ ok = $true; message = "Enabled '$name' at startup." } | ConvertTo-Json -Compress
        } else {
          $val = (Get-ItemProperty $runPath -Name $name -ErrorAction SilentlyContinue).$name
          if ($val) {
            New-Item -Path $backupPath -Force | Out-Null
            Set-ItemProperty -Path $backupPath -Name $name -Value $val -Force
            Remove-ItemProperty -Path $runPath -Name $name -Force
          }
          [PSCustomObject]@{ ok = $true; message = "Disabled '$name' safely (backed up for 1-click restore)." } | ConvertTo-Json -Compress
        }
      } else {
        if (-not (Test-Path $approvedPath)) { New-Item -Path $approvedPath -Force | Out-Null }
        $b = if (${enable ? '$true' : '$false'}) { [byte[]](2,0,0,0,0,0,0,0,0,0,0,0) } else { [byte[]](3,0,0,0,0,0,0,0,0,0,0,0) }
        Set-ItemProperty -Path $approvedPath -Name $name -Value $b -Type Binary -ErrorAction Stop
        [PSCustomObject]@{ ok = $true; message = "$(if (${enable ? '$true' : '$false'}) { 'Enabled' } else { 'Disabled' }) '$name'." } | ConvertTo-Json -Compress
      }
    } catch {
      [PSCustomObject]@{ ok = $false; message = "Requires Administrator privileges for HKLM items: $($_.Exception.Message)" } | ConvertTo-Json -Compress
    }
  `;

  const res = await runPowerShellJson<{ ok: boolean; message: string }>(script, {
    ok: false,
    message: 'Failed to update startup entry.'
  });
  appendAuditEntry({
    action: enable ? 'Enable Startup App' : 'Disable Startup App',
    summary: `${name} (${hive}): ${res.message}`,
    status: res.ok ? 'success' : 'error'
  });
  return res;
}

export async function getTweakState(): Promise<TweakState> {
  const script = `
    $plans = @()
    $lines = powercfg /list
    foreach ($line in $lines) {
      if ($line -match '([0-9a-fA-F\-]{36})\s+\((.+?)\)\s*(\*)?') {
        $plans += [PSCustomObject]@{
          guid = $matches[1]
          name = $matches[2]
          isActive = ($matches[3] -eq '*')
        }
      }
    }

    $vfx = (Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects' -Name 'VisualFXSetting' -ErrorAction SilentlyContinue).VisualFXSetting
    $vfxMode = if ($vfx -eq 2) { 'performance' } elseif ($vfx -eq 1) { 'quality' } else { 'custom' }

    $gm = (Get-ItemProperty 'HKCU:\\Software\\Microsoft\\GameBar' -Name 'AutoGameModeEnabled' -ErrorAction SilentlyContinue).AutoGameModeEnabled
    $gameMode = if ($null -eq $gm) { $true } else { [bool]($gm -eq 1) }

    $iface = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric | Select-Object -First 1
    $alias = if ($iface) { $iface.InterfaceAlias } else { '' }
    $servers = @()
    if ($alias) {
      $dns = Get-DnsClientServerAddress -InterfaceAlias $alias -AddressFamily IPv4 -ErrorAction SilentlyContinue
      if ($dns -and $dns.ServerAddresses) { $servers = @($dns.ServerAddresses) }
    }
    $joined = $servers -join ','
    $preset = if ($joined -eq '1.1.1.1,1.0.0.1') { 'cloudflare' }
      elseif ($joined -eq '8.8.8.8,8.8.4.4') { 'google' }
      elseif ($joined -eq '9.9.9.9,149.112.112.112') { 'quad9' }
      elseif ($servers.Count -eq 0) { 'isp' }
      else { 'custom' }

    [PSCustomObject]@{
      powerPlans = @($plans)
      visualFxMode = $vfxMode
      gameModeEnabled = $gameMode
      dns = @{
        interfaceAlias = $alias
        servers = $servers
        preset = $preset
      }
    } | ConvertTo-Json -Compress -Depth 4
  `;

  return runPowerShellJson<TweakState>(script, {
    powerPlans: [],
    visualFxMode: 'custom',
    gameModeEnabled: true,
    dns: { interfaceAlias: '', servers: [], preset: 'isp' }
  });
}

export async function setPowerPlan(guid: string): Promise<{ ok: boolean; message: string }> {
  const safeGuid = sanitizeGuid(guid);
  const script = `
    powercfg /setactive ${safeGuid}
    if ($LASTEXITCODE -eq 0) {
      [PSCustomObject]@{ ok = $true; message = 'Power plan switched successfully.' } | ConvertTo-Json -Compress
    } else {
      [PSCustomObject]@{ ok = $false; message = 'Failed to switch power plan.' } | ConvertTo-Json -Compress
    }
  `;
  const res = await runPowerShellJson<{ ok: boolean; message: string }>(script, {
    ok: false,
    message: 'Failed to switch power plan.'
  });
  appendAuditEntry({
    action: 'Power Plan Change',
    summary: `Switched active plan to ${safeGuid}`,
    status: res.ok ? 'success' : 'error'
  });
  return res;
}

export async function setVisualFxMode(mode: 'quality' | 'performance'): Promise<{ ok: boolean; message: string }> {
  const settingVal = mode === 'performance' ? 2 : 1;
  const animVal = mode === 'performance' ? '0' : '1';
  const script = `
    $vfxPath = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects'
    if (-not (Test-Path $vfxPath)) { New-Item -Path $vfxPath -Force | Out-Null }
    Set-ItemProperty -Path $vfxPath -Name 'VisualFXSetting' -Value ${settingVal} -Type DWord -Force
    Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop\\WindowMetrics' -Name 'MinAnimate' -Value '${animVal}' -Force
    [PSCustomObject]@{ ok = $true; message = 'Visual effects set to ${mode} mode.' } | ConvertTo-Json -Compress
  `;
  const res = await runPowerShellJson<{ ok: boolean; message: string }>(script, {
    ok: false,
    message: 'Failed to update visual effects.'
  });
  appendAuditEntry({
    action: 'Visual Effects Mode',
    summary: `Set Windows visual effects to ${mode}`,
    status: res.ok ? 'success' : 'error'
  });
  return res;
}

export async function setDnsPreset(
  preset: 'isp' | 'cloudflare' | 'google' | 'quad9'
): Promise<{ ok: boolean; message: string }> {
  const map: Record<typeof preset, string[]> = {
    isp: [],
    cloudflare: ['1.1.1.1', '1.0.0.1'],
    google: ['8.8.8.8', '8.8.4.4'],
    quad9: ['9.9.9.9', '149.112.112.112']
  };
  const servers = map[preset];
  const script = `
    try {
      $iface = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction Stop | Sort-Object RouteMetric | Select-Object -First 1
      if (-not $iface) { throw 'No active default network interface found.' }
      ${
        servers.length === 0
          ? `Set-DnsClientServerAddress -InterfaceIndex $iface.InterfaceIndex -ResetServerAddresses -ErrorAction Stop`
          : `Set-DnsClientServerAddress -InterfaceIndex $iface.InterfaceIndex -ServerAddresses @('${servers.join("','")}') -ErrorAction Stop`
      }
      Clear-DnsClientCache -ErrorAction SilentlyContinue
      [PSCustomObject]@{ ok = $true; message = 'DNS updated to ${preset.toUpperCase()} on ' + $iface.InterfaceAlias } | ConvertTo-Json -Compress
    } catch {
      [PSCustomObject]@{ ok = $false; message = 'DNS update requires Administrator privileges: ' + $_.Exception.Message } | ConvertTo-Json -Compress
    }
  `;
  const res = await runPowerShellJson<{ ok: boolean; message: string }>(script, {
    ok: false,
    message: 'Failed to update DNS.'
  });
  appendAuditEntry({
    action: 'DNS Preset Update',
    summary: res.message,
    status: res.ok ? 'success' : 'error'
  });
  return res;
}

export async function runSsdTrim(): Promise<{ ok: boolean; message: string }> {
  const script = `
    try {
      Optimize-Volume -DriveLetter C -ReTrim -ErrorAction Stop
      [PSCustomObject]@{ ok = $true; message = 'SSD ReTrim completed on C: drive.' } | ConvertTo-Json -Compress
    } catch {
      [PSCustomObject]@{ ok = $false; message = 'SSD ReTrim requires Administrator privileges: ' + $_.Exception.Message } | ConvertTo-Json -Compress
    }
  `;
  const res = await runPowerShellJson<{ ok: boolean; message: string }>(script, {
    ok: false,
    message: 'Failed to run SSD TRIM.'
  });
  appendAuditEntry({
    action: 'SSD TRIM',
    summary: res.message,
    status: res.ok ? 'success' : 'error'
  });
  return res;
}

export async function createRestorePoint(): Promise<{ ok: boolean; message: string }> {
  const script = `
    try {
      Enable-ComputerRestore -Drive 'C:\\' -ErrorAction SilentlyContinue
      Checkpoint-Computer -Description 'PulseCore Optimizer Safety Point' -RestorePointType 'MODIFY_SETTINGS' -ErrorAction Stop
      [PSCustomObject]@{ ok = $true; message = 'System Restore Point created safely.' } | ConvertTo-Json -Compress
    } catch {
      [PSCustomObject]@{ ok = $false; message = 'Creating a System Restore Point requires Administrator privileges (or System Protection enabled): ' + $_.Exception.Message } | ConvertTo-Json -Compress
    }
  `;
  const res = await runPowerShellJson<{ ok: boolean; message: string }>(script, {
    ok: false,
    message: 'Failed to create restore point.'
  });
  appendAuditEntry({
    action: 'System Restore Point',
    summary: res.message,
    status: res.ok ? 'success' : 'error'
  });
  return res;
}

export async function relaunchElevated(execPath: string, appArgs: string[]): Promise<boolean> {
  const safeExe = execPath.replace(/'/g, "''");
  const argList = appArgs
    .filter((a) => !a.includes('\n'))
    .map((a) => `'${a.replace(/'/g, "''")}'`)
    .join(',');
  const script = `
    try {
      ${
        argList
          ? `Start-Process -FilePath '${safeExe}' -ArgumentList @(${argList}) -Verb RunAs -ErrorAction Stop`
          : `Start-Process -FilePath '${safeExe}' -Verb RunAs -ErrorAction Stop`
      }
      'OK'
    } catch {
      'CANCELLED'
    }
  `;
  const out = await runPowerShell(script, 15000);
  return out === 'OK';
}
