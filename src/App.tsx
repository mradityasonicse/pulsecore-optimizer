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

export const App: React.FC = () => {
  const [tab, setTab] = useState<TabId>('turbo');
  const [soundEnabled, setSoundEnabled] = useState(true);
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

  const handleTurboBoost = async (options: TurboOptions): Promise<TurboResult> => {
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
  };

  const navItems: Array<{ id: TabId; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'turbo', label: 'Turbo Boost', icon: Zap },
    { id: 'processes', label: 'RAM & Processes', icon: Cpu },
    { id: 'junk', label: 'Junk Cleaner', icon: HardDrive },
    { id: 'startup', label: 'Startup Apps', icon: Power },
    { id: 'tweaks', label: 'System Tweaks', icon: SlidersHorizontal },
    { id: 'history', label: 'Audit Log', icon: ScrollText }
  ];

  return (
    <div className="flex h-screen w-screen flex-col bg-[#090B0E] text-slate-100 select-none">
      <TitleBar
        isAdmin={telemetry?.isAdmin ?? false}
        hostname={telemetry?.hostname ?? ''}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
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

      <div className="flex min-h-0 flex-1">
        {/* Sidebar Rail */}
        <aside className="flex w-56 shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#0B0E12] p-3">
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
                  className={`relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                    active ? 'text-white' : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="activeNavPill"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="absolute inset-0 rounded-lg border border-emerald-500/35 bg-emerald-500/[0.12]"
                    />
                  )}
                  <Icon className={`relative z-10 h-4 w-4 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3 text-[11px] text-slate-400">
            <div className="font-semibold text-slate-200">100% Free & Open Source</div>
            <p className="mt-1 leading-relaxed text-slate-500">
              Zero telemetry, zero ads, strict allowlist protection. MIT Licensed.
            </p>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 flex-1 overflow-y-auto p-5">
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
              className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md ${
                t.type === 'ok'
                  ? 'border-emerald-500/35 bg-[#0F1814]/95 text-emerald-200'
                  : 'border-rose-500/35 bg-[#191014]/95 text-rose-200'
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
