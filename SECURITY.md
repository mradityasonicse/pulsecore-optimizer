# Security Model

- **Zero Shell Injection:** No string-concatenated `cmd.exe` calls. All system commands use `execFile` with UTF-16LE `-EncodedCommand` and strict input validation (`sanitizeProcessName`, `sanitizeGuid`, closed ID sets).
- **Renderer Sandboxing:** `contextIsolation: true`, `nodeIntegration: false`, strict Content Security Policy in `index.html`.
- **Non-Destructive Defaults:**
  - Browser cleaning targets only `Cache` and `Code Cache` directories — never cookies, sessions, history, or saved passwords.
  - Disabling HKCU startup entries backs up original registry values under `HKCU\Software\PulseCore\DisabledStartup`.
  - Users can create a Windows System Restore Point directly from the titlebar before running deep system tweaks.
- **Least Privilege:** Runs as standard user (`asInvoker`) by default and prompts via Windows UAC only when the user explicitly clicks **Run as Admin**.
