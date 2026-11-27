import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, CheckCircle2, Cpu, HardDrive, Activity, Clock, ShieldCheck, Check } from 'lucide-react';
import type { SystemTelemetry, TurboOptions, TurboResult } from '../../shared/types';
import { LiveSparkline, RingGauge, type TelemetryPoint } from './TelemetryCharts';
import { SpotlightCard } from './SpotlightCard';
import { AnimatedNumber } from './AnimatedNumber';

interface TurboPanelProps {
  telemetry: SystemTelemetry | null;
  history: TelemetryPoint[];
  onTurboBoost: (options: TurboOptions) => Promise<TurboResult>;
  isBoosting: boolean;
  lastResult: TurboResult | null;
}

function formatUptime(sec: number): string {
  const days = Math.floor(sec / 86400);
  const hrs = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}d ${hrs}h ${mins}m`;
  return `${hrs}h ${mins}m`;
}

export const TurboPanel: React.FC<TurboPanelProps> = ({
  telemetry,
  history,
  onTurboBoost,
  isBoosting,
  lastResult
}) => {
  const [options, setOptions] = useState<TurboOptions>({
    stopBloatApps: true,
    trimWorkingSets: true,
    cleanSafeTemp: true,
    flushDns: true,
    enableHighPerfPlan: false
  });

  const toggleOpt = (key: keyof TurboOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const healthScore = useMemo(() => {
    if (!telemetry) return 100;
    const ramPenalty = Math.max(0, telemetry.ramUsedPct - 45) * 0.65;
    const cpuPenalty = Math.max(0, telemetry.cpuLoadPct - 35) * 0.45;
    const diskPenalty = Math.max(0, telemetry.disk.usedPct - 75) * 0.5;
    return Math.max(25, Math.min(99, Math.round(100 - ramPenalty - cpuPenalty - diskPenalty)));
  }, [telemetry]);

  const optionItems: Array<{ key: keyof TurboOptions; title: string; desc: string; tag: string }> = [
    {
      key: 'stopBloatApps',
      title: 'Stop Idle Background Bloat',
      desc: 'Closes Copilot, Widgets, Overlays & OEM updaters safely',
      tag: 'RAM'
    },
    {
      key: 'trimWorkingSets',
      title: 'Trim Process Working Sets',
      desc: 'Reclaims unused memory pages via Win32 EmptyWorkingSet',
      tag: 'WIN32'
    },
    {
      key: 'cleanSafeTemp',
      title: 'Purge User Temp Leftovers',
      desc: 'Removes stale %TEMP% files without touching personal data',
      tag: 'DISK'
    },
    {
      key: 'flushDns',
      title: 'Flush DNS Resolver Cache',
      desc: 'Clears stale DNS records for snappier network lookups',
      tag: 'NET'
    },
    {
      key: 'enableHighPerfPlan',
      title: 'High Performance Power',
      desc: 'Unlocks maximum CPU boost clock responsiveness',
      tag: 'CPU'
    }
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-12 gap-4">
        {/* Main Telemetry & 1-Click Boost Bento Hero */}
        <SpotlightCard className="col-span-12 lg:col-span-7 p-5">
          {isBoosting && (
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: '100%' }}
              transition={{ repeat: Infinity, duration: 1.35, ease: 'linear' }}
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-emerald-400/10 to-transparent"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                  <ShieldCheck className="h-3 w-3" /> Safe Non-Destructive Engine
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-mono text-cyan-200">
                  Health Index <AnimatedNumber value={healthScore} className="font-semibold text-white" />/100
                </span>
              </div>
              <h1 className="font-display mt-2.5 text-2xl font-semibold tracking-tight text-white">
                System Performance Command
              </h1>
              <p className="mt-0.5 text-xs text-slate-400">
                Real Win32 memory reclamation, background bloat cleanup, and latency tuning.
              </p>
            </div>

            <motion.button
              whileHover={{ scale: 1.025 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              onClick={() => void onTurboBoost(options)}
              disabled={isBoosting}
              className="relative inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_28px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.45)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:opacity-60"
            >
              <Zap className={`h-4 w-4 ${isBoosting ? 'animate-pulse' : ''}`} />
              <span>{isBoosting ? 'Optimizing System...' : '1-Click Turbo Boost'}</span>
            </motion.button>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-4 py-1">
            <RingGauge
              value={telemetry?.ramUsedPct ?? 0}
              label="Memory"
              sublabel={telemetry ? `${telemetry.ramUsedGB} / ${telemetry.ramTotalGB} GB` : 'Reading...'}
              color={
                (telemetry?.ramUsedPct ?? 0) > 82
                  ? '#ef4444'
                  : (telemetry?.ramUsedPct ?? 0) > 65
                  ? '#f59e0b'
                  : '#10b981'
              }
            />
            <RingGauge
              value={telemetry?.cpuLoadPct ?? 0}
              label="CPU Load"
              sublabel={telemetry ? `${telemetry.cpuLoadPct}% active` : 'Reading...'}
              color="#22d3ee"
            />
            <RingGauge
              value={telemetry?.disk.usedPct ?? 0}
              label={`Disk ${telemetry?.disk.drive ?? 'C:'}`}
              sublabel={telemetry ? `${telemetry.disk.freeGB} GB free` : 'Reading...'}
              color="#38bdf8"
            />
          </div>

          <AnimatePresence>
            {lastResult && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.09] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>Turbo Boost Complete in {(lastResult.durationMs / 1000).toFixed(1)}s</span>
                  </div>
                  <div className="font-mono text-xs text-emerald-300">
                    RAM: {lastResult.beforeUsedGB} GB → {lastResult.afterUsedGB} GB ({lastResult.freedRamMB} MB freed)
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-3 font-mono text-[11px] text-slate-300">
                  <span>• {lastResult.stoppedProcesses.length} bloat group(s) closed</span>
                  <span>• {lastResult.trimmedCount} processes trimmed</span>
                  <span>• {lastResult.junkFreedMB} MB temp purged</span>
                  {lastResult.dnsFlushed && <span>• DNS cache flushed</span>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </SpotlightCard>

        {/* Live Telemetry Stream & Hardware Spec Card */}
        <SpotlightCard
          spotlightColor="rgba(34, 211, 238, 0.12)"
          className="col-span-12 lg:col-span-5 flex flex-col justify-between p-5"
        >
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-400">
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                Real-Time Load Oscilloscope
              </div>
              <div className="font-mono text-xs text-emerald-300">
                {telemetry ? (
                  <>
                    <AnimatedNumber value={telemetry.ramFreeGB} decimals={2} suffix=" GB" /> Free
                  </>
                ) : (
                  '--'
                )}
              </div>
            </div>
            <LiveSparkline points={history} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/[0.07] pt-4 text-xs">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Cpu className="h-3.5 w-3.5 text-cyan-400" /> Processor
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-slate-100" title={telemetry?.cpuName}>
                {telemetry?.cpuName ?? 'Detecting...'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Clock className="h-3.5 w-3.5 text-amber-400" /> Uptime & Power
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-slate-100">
                {telemetry ? `${formatUptime(telemetry.uptimeSeconds)} · ${telemetry.activePowerPlan}` : '--'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <HardDrive className="h-3.5 w-3.5 text-sky-400" /> Commit Charge
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-100">
                {telemetry ? `${telemetry.committedGB} / ${telemetry.commitLimitGB} GB` : '--'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> OS & Storage
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-slate-100">
                {telemetry ? `${telemetry.osName} · ${telemetry.disk.isSSD ? 'NVMe/SSD' : 'HDD'}` : '--'}
              </div>
            </div>
          </div>
        </SpotlightCard>
      </div>

      {/* Boost Checklist */}
      <SpotlightCard className="p-5">
        <div className="mb-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-white">Turbo Boost Pipeline</h2>
            <span className="rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              Ctrl + B
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            {Object.values(options).filter(Boolean).length} / {optionItems.length} stages armed
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {optionItems.map((item) => {
            const active = options[item.key];
            return (
              <motion.button
                key={item.key}
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => toggleOpt(item.key)}
                className={`group text-left rounded-xl border p-3.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                  active
                    ? 'border-emerald-500/45 bg-emerald-500/[0.09] shadow-[inset_0_1px_0_rgba(16,185,129,0.2)]'
                    : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.045]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded border border-white/10 bg-black/30 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-slate-300">
                    {item.tag}
                  </span>
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-md border transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                        : 'border-white/20 bg-transparent text-transparent'
                    }`}
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                </div>
                <div className="mt-2.5 text-xs font-semibold text-slate-100">{item.title}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{item.desc}</p>
              </motion.button>
            );
          })}
        </div>
      </SpotlightCard>
    </div>
  );
};
