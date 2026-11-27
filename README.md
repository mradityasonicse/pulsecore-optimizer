# PulseCore Optimizer

**100% Free, Open-Source, Zero-Bloat Windows 10/11 Performance & Memory Optimizer.**

No subscriptions, no fake "registry errors", no telemetry, and zero risk to personal files or developer workflows.

## Key Capabilities

- **1-Click Turbo Boost:** Safely closes verified background bloatware (`Copilot`, `Widgets`, `NVIDIA Overlay`, OEM updaters), reclaims leaked RAM via Win32 `EmptyWorkingSet`, purges `%TEMP%` leftovers, and flushes DNS cache — with exact **Before vs After** MB/GB telemetry.
- **Live Hardware Telemetry:** Real-time CPU, RAM, Commit Charge, Disk SSD/HDD usage, Power Plan, and Uptime gauges + live sparkline stream.
- **Process & RAM Inspector:** Categorizes active processes (`Bloat`, `Browser`, `Utility`, `Dev`, `System`) with a strict allowlist so core OS, antivirus, and IDEs are never terminated.
- **Deep Disk & Cache Cleaner:** Preview exact byte sizes of `%TEMP%`, browser asset caches (never touching passwords/cookies/bookmarks), DirectX/NVIDIA shader caches, Windows Temp, Windows Update cache, and Recycle Bin before cleaning.
- **Startup & Auto-Launch Control:** Toggle `HKCU` and `HKLM` startup entries with automatic registry backup (`HKCU\Software\PulseCore\DisabledStartup`) for 1-click restoration.
- **System Tweaks:** Power Plan switcher (`Balanced` / `High Performance` / `Ultimate`), Visual Effects responsiveness mode, Fast DNS presets (`Cloudflare 1.1.1.1`, `Google 8.8.8.8`, `Quad9`), SSD TRIM (`Optimize-Volume -ReTrim`), and 1-click **Windows System Restore Point**.
- **Full Audit Log:** Every operation is logged locally with timestamps and exact MB reclaimed.

## Tech Stack

- **Desktop Shell:** Electron 34 (`contextIsolation: true`, `nodeIntegration: false`)
- **UI & Motion:** React 19, TypeScript, Tailwind CSS v4, Framer Motion
- **System Engine:** Native Windows PowerShell + Win32 `psapi.dll` (`EmptyWorkingSet`) via UTF-16LE `-EncodedCommand`
- **Packaging:** `electron-builder` (NSIS Setup `.exe` + Portable `.exe`)

## Development & Building

```bash
npm install
npm run typecheck
npm test
npm run build
npm run pack:win
```

Built Windows artifacts are generated in `release/`:
- `PulseCore-Optimizer-1.0.0-Portable.exe` (zero-install portable binary)
- `PulseCore-Optimizer-1.0.0-Setup.exe` (Windows NSIS installer)
