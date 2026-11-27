import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap,
  Cpu,
  HardDrive,
  Power,
  SlidersHorizontal,
  ScrollText,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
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
import { AtmosphereCanvas } from './components/AtmosphereCanvas';
import { TitleBar } from './components/TitleBar';
import { TurboPanel } from './components/TurboPanel';
import { ProcessManager } from './components/ProcessManager';
import { JunkCleaner } from './components/JunkCleaner';
import { StartupManager } from './components/StartupManager';
import { TweaksPanel } from './components/TweaksPanel';
import { AuditHistory } from './components/AuditHistory';
import type { TelemetryPoint } from './components/TelemetryCharts';
import { playBoostChime, playClickHaptic } from './utils/sound';

type TabId = 'turbo' | 'processes' | 'junk' | 'startup' | 'tweaks' | 'history';

interface ToastMessage {
  id: number;
  type: 'ok' | 'err';
  text: string;
}

const TAB_ORDER: TabId[] = ['turbo', 'processes', 'junk', 'startup', 'tweaks', 'history'];

export const App: React.FC = () => {
  const [tab, setTab] = useState<TabId>('turbo');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [historyPoints, setHistoryPoints] = useState<TelemetryPoint[]>([]);
  const [processes, setProcesses] = useState<ProcessGroupInfo[]>([]);
  const [junkItems, setJunkItems] = useState<JunkScanItem[]>([]);
  const [startupItems, setStartupItems] = useState<StartupEntry[]>([]);
  const [tweakState, setTweakState] = useState<TweakState | null>(null);
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);

  const [isBoosting, setIsBoosting] = useState(false);
  const [lastBoost, setLastBoost] = useState<TurboResult | null>(null);
  const [loadingProcs, setLoadingProcs] = useState(false);
  const [scanningJunk, setScanningJunk] = useState(false);
  const [cleaningJunk, setCleaningJunk] = useState(false);
  const [loadingStartup, setLoadingStartup] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: 'ok' | 'err', text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshTelemetry = useCallback(async () => {
    try {
      const t = await window.pulseCore.getTelemetry();
      setTelemetry(t);
      setHistoryPoints((prev) => [...prev.slice(-39), { ramPct: t.ramUsedPct, cpuPct: t.cpuLoadPct }]);
    } catch {
      // ignore transient poll error
    }
  }, []);

  const refreshProcesses = useCallback(async () => {
    setLoadingProcs(true);
    try {
      setProcesses(await window.pulseCore.getProcesses());
    } finally {
      setLoadingProcs(false);
    }
  }, []);

  const refreshStartup = useCallback(async () => {
    setLoadingStartup(true);
    try {
      setStartupItems(await window.pulseCore.getStartupItems());
    } finally {
      setLoadingStartup(false);
    }
  }, []);

  const refreshTweaks = useCallback(async () => {
    setTweakState(await window.pulseCore.getTweakState());
  }, []);

  const refreshAudit = useCallback(async () => {
    setAuditEntries(await window.pulseCore.getAuditHistory());
  }, []);

  useEffect(() => {
    void refreshTelemetry();
    const timer = setInterval(() => void refreshTelemetry(), 2500);
    return () => clearInterval(timer);
  }, [refreshTelemetry]);

  useEffect(() => {
    if (tab === 'processes') void refreshProcesses();
    else if (tab === 'startup') void refreshStartup();
    else if (tab === 'tweaks') void refreshTweaks();
    else if (tab === 'history') void refreshAudit();
  }, [tab, refreshProcesses, refreshStartup, refreshTweaks, refreshAudit]);

  const handleTurboBoost = useCallback(
    async (options: TurboOptions): Promise<TurboResult> => {
      playClickHaptic(soundEnabled);
      setIsBoosting(true);
      try {
        const res = await window.pulseCore.runTurboBoost(options);
        setLastBoost(res);
        playBoostChime(soundEnabled);
        pushToast('ok', `Turbo Boost freed ${res.freedRamMB} MB RAM & ${res.junkFreedMB} MB temp`);
        await Promise.all([refreshTelemetry(), refreshAudit()]);
        return res;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Turbo Boost failed';
        pushToast('err', msg);
        throw err;
      } finally {
        setIsBoosting(false);
      }
    },
    [soundEnabled, pushToast, refreshTelemetry, refreshAudit]
  );

  // Keyboard shortcuts: Ctrl+1..6 switches tabs, Ctrl+B runs Turbo Boost
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 6) {
        e.preventDefault();
        playClickHaptic(soundEnabled);
        setTab(TAB_ORDER[num - 1]);
      } else if (e.key.toLowerCase() === 'b' && !isBoosting) {
        e.preventDefault();
        void handleTurboBoost({
          stopBloatApps: true,
          trimWorkingSets: true,
          cleanSafeTemp: true,
          flushDns: true,
          enableHighPerfPlan: false
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [soundEnabled, isBoosting, handleTurboBoost]);

  const navItems: Array<{ id: TabId; label: string; shortcut: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'turbo', label: 'Turbo Boost', shortcut: '⌃1', icon: Zap },
    { id: 'processes', label: 'RAM & Processes', shortcut: '⌃2', icon: Cpu },
    { id: 'junk', label: 'Junk Cleaner', shortcut: '⌃3', icon: HardDrive },
    { id: 'startup', label: 'Startup Apps', shortcut: '⌃4', icon: Power },
    { id: 'tweaks', label: 'System Tweaks', shortcut: '⌃5', icon: SlidersHorizontal },
    { id: 'history', label: 'Audit Log', shortcut: '⌃6', icon: ScrollText }
  ];

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#07090C] text-slate-100 select-none">
      <AtmosphereCanvas />

      <TitleBar
        isAdmin={telemetry?.isAdmin ?? false}
        hostname={telemetry?.hostname ?? ''}
        soundEnabled={soundEnabled}
        alwaysOnTop={alwaysOnTop}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        onTogglePin={async () => {
          playClickHaptic(soundEnabled);
          const next = await window.pulseCore.setAlwaysOnTop(!alwaysOnTop);
          setAlwaysOnTop(next);
          pushToast('ok', next ? 'Window pinned Always-on-Top' : 'Window unpinned');
        }}
        busyAction={busyAction}
        onElevate={async () => {
          playClickHaptic(soundEnabled);
          const ok = await window.pulseCore.relaunchAsAdmin();
          if (!ok) pushToast('err', 'UAC elevation was cancelled.');
        }}
        onCreateRestorePoint={async () => {
          playClickHaptic(soundEnabled);
          setBusyAction('restore-point');
          try {
            const res = await window.pulseCore.createRestorePoint();
            pushToast(res.ok ? 'ok' : 'err', res.message);
            await refreshAudit();
          } finally {
            setBusyAction(null);
          }
        }}
      />

      <div className="relative z-10 flex min-h-0 flex-1">
        {/* Sidebar Rail */}
        <aside className="flex w-60 shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#090C10]/75 p-3 backdrop-blur-md">
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    playClickHaptic(soundEnabled);
                    setTab(item.id);
                  }}
                  className={`relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50 ${
                    active ? 'text-white' : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="activeNavPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5">
                    <Icon className={`h-4 w-4 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                    <span>{item.label}</span>
                  </span>
                  <span className="relative z-10 font-mono text-[10px] text-slate-500">{item.shortcut}</span>
                </button>
              );
            })}
          </nav>

          <div className="space-y-2.5">
            {telemetry && (
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Live Memory</span>
                  <span className="font-mono font-semibold text-emerald-300">
                    {telemetry.ramUsedPct.toFixed(0)}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                    animate={{ width: `${Math.min(100, telemetry.ramUsedPct)}%` }}
                    transition={{ type: 'spring', stiffness: 140, damping: 22 }}
                  />
                </div>
                <div className="mt-1.5 font-mono text-[10px] text-slate-500">
                  {telemetry.ramFreeGB} GB free of {telemetry.ramTotalGB} GB
                </div>
              </div>
            )}

            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-[11px] text-slate-400">
              <div className="font-semibold text-slate-200">100% Free & Open Source</div>
              <p className="mt-1 leading-relaxed text-slate-500">
                Zero telemetry, zero ads, strict allowlist protection. MIT Licensed.
              </p>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 flex-1 overflow-y-auto p-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              {tab === 'turbo' && (
                <TurboPanel
                  telemetry={telemetry}
                  history={historyPoints}
                  onTurboBoost={handleTurboBoost}
                  isBoosting={isBoosting}
                  lastResult={lastBoost}
                />
              )}

              {tab === 'processes' && (
                <ProcessManager
                  processes={processes}
                  loading={loadingProcs}
                  onRefresh={() => void refreshProcesses()}
                  onTrim={async (name) => {
                    playClickHaptic(soundEnabled);
                    const res = await window.pulseCore.trimProcess(name);
                    pushToast('ok', `Trimmed ${name}: ${res.freedMB} MB reclaimed`);
                    await Promise.all([refreshProcesses(), refreshTelemetry()]);
                  }}
                  onStop={async (name) => {
                    playClickHaptic(soundEnabled);
                    const res = await window.pulseCore.stopProcessGroup(name);
                    pushToast('ok', `Stopped ${name} (${res.stopped} proc, ~${res.freedMB} MB freed)`);
                    await Promise.all([refreshProcesses(), refreshTelemetry()]);
                  }}
                />
              )}

              {tab === 'junk' && (
                <JunkCleaner
                  items={junkItems}
                  scanning={scanningJunk}
                  cleaning={cleaningJunk}
                  isAdmin={telemetry?.isAdmin ?? false}
                  onScan={async () => {
                    playClickHaptic(soundEnabled);
                    setScanningJunk(true);
                    try {
                      setJunkItems(await window.pulseCore.scanJunk());
                    } finally {
                      setScanningJunk(false);
                    }
                  }}
                  onClean={async (ids) => {
                    playClickHaptic(soundEnabled);
                    setCleaningJunk(true);
                    try {
                      const res = await window.pulseCore.cleanJunk(ids);
                      playBoostChime(soundEnabled);
                      pushToast('ok', `Cleaned ${res.freedMB} MB (${res.deletedFiles} files)`);
                      setJunkItems(await window.pulseCore.scanJunk());
                      await refreshTelemetry();
                    } finally {
                      setCleaningJunk(false);
                    }
                  }}
                />
              )}

              {tab === 'startup' && (
                <StartupManager
                  items={startupItems}
                  loading={loadingStartup}
                  isAdmin={telemetry?.isAdmin ?? false}
                  onRefresh={() => void refreshStartup()}
                  onToggle={async (id, enable) => {
                    playClickHaptic(soundEnabled);
                    const res = await window.pulseCore.toggleStartupItem(id, enable);
                    pushToast(res.ok ? 'ok' : 'err', res.message);
                    await refreshStartup();
                  }}
                />
              )}

              {tab === 'tweaks' && (
                <TweaksPanel
                  state={tweakState}
                  isAdmin={telemetry?.isAdmin ?? false}
                  onSetPowerPlan={async (guid) => {
                    playClickHaptic(soundEnabled);
                    const res = await window.pulseCore.setPowerPlan(guid);
                    pushToast(res.ok ? 'ok' : 'err', res.message);
                    await Promise.all([refreshTweaks(), refreshTelemetry()]);
                  }}
                  onSetVisualFx={async (mode) => {
                    playClickHaptic(soundEnabled);
                    const res = await window.pulseCore.setVisualFxMode(mode);
                    pushToast(res.ok ? 'ok' : 'err', res.message);
                    await refreshTweaks();
                  }}
                  onSetDns={async (preset) => {
                    playClickHaptic(soundEnabled);
                    const res = await window.pulseCore.setDnsPreset(preset);
                    pushToast(res.ok ? 'ok' : 'err', res.message);
                    await refreshTweaks();
                  }}
                  onSsdTrim={async () => {
                    playClickHaptic(soundEnabled);
                    const res = await window.pulseCore.runSsdTrim();
                    pushToast(res.ok ? 'ok' : 'err', res.message);
                  }}
                />
              )}

              {tab === 'history' && (
                <AuditHistory
                  entries={auditEntries}
                  onClear={async () => {
                    await window.pulseCore.clearAuditHistory();
                    await refreshAudit();
                    pushToast('ok', 'Audit log cleared');
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Floating Toast Stack */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }}
              className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-md ${
                t.type === 'ok'
                  ? 'border-emerald-500/35 bg-[#0C1813]/95 text-emerald-200'
                  : 'border-rose-500/35 bg-[#1B0F13]/95 text-rose-200'
              }`}
            >
              {t.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              )}
              <span>{t.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default App;
