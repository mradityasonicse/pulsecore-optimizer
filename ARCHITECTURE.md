# Architecture Overview

PulseCore follows a strict 3-layer Electron security boundary:

1. **Renderer (`src/`):** React 19 + Tailwind CSS v4 + Framer Motion UI. Has zero direct Node.js or OS access. Communicates exclusively through `window.pulseCore` exposed by `preload.ts`.
2. **IPC Preload (`electron/preload.ts`):** Exposes a strictly typed `PulseCoreApi` via `contextBridge.exposeInMainWorld`.
3. **Main & Windows Engine (`electron/main.ts`, `electron/optimizer.ts`, `electron/safety.ts`, `electron/powershell.ts`):**
   - Validates and sanitizes all user inputs (`sanitizeProcessName`, `sanitizeGuid`, enum allowlists).
   - Executes Windows operations via `execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', ...])`.
   - Enforces `CRITICAL_PROCESS_ALLOWLIST` so OS, security, and active developer tools are never stopped.
   - Persists audit history locally under `%APPDATA%\pulsecore-optimizer\PulseCoreData\audit-history.json`.
