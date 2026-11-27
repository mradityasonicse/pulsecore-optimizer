import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, CheckCircle2, Cpu, HardDrive, Activity, Clock, ShieldCheck } from 'lucide-react';
import type { SystemTelemetry, TurboOptions, TurboResult } from '../../shared/types';
import { LiveSparkline, RingGauge, type TelemetryPoint } from './TelemetryCharts';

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

  const optionItems: Array<{ key: keyof TurboOptions; title: string; desc: string }> = [
    {
      key: 'stopBloatApps',
      title: 'Stop Idle Background Bloat',
      desc: 'Closes Copilot, Widgets, Overlays & OEM updaters safely'
    },
    {
      key: 'trimWorkingSets',
      title: 'Trim Process Working Sets',
      desc: 'Reclaims leaked/unused RAM pages via Win32 EmptyWorkingSet'
    },
    {
      key: 'cleanSafeTemp',
      title: 'Purge User Temp Leftovers',
      desc: 'Removes stale %TEMP% files without touching personal data'
    },
    {
      key: 'flushDns',
      title: 'Flush DNS Resolver Cache',
      desc: 'Clears stale DNS records for snappier network lookups'
    },
    {
      key: 'enableHighPerfPlan',
      title: 'Switch to High Performance Power',
      desc: 'Unlocks maximum CPU boost clock responsiveness'
    }
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-12 gap-4">
        {/* Main Telemetry & 1-Click Boost Bento Hero */}
        <section className="col-span-12 lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#0F1318] p-5 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                <ShieldCheck className="h-3 w-3" /> Safe Non-Destructive Engine
              </div>
              <h1 className="mt-2 text-xl font-semibold tracking-tight text-white">
                System Performance Command
              </h1>
              <p className="text-xs text-slate-400">
                Real Win32 memory reclamation, bloat cleanup, and latency tuning. Zero data loss.
              </p>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => void onTurboBoost(options)}
              disabled={isBoosting}
              className="relative inline-flex items-center gap-2.5 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.35)] transition hover:bg-emerald-400 disabled:opacity-60"
            >
              <Zap className={`h-4 w-4 ${isBoosting ? 'animate-pulse' : ''}`} />
              <span>{isBoosting ? 'Boosting System...' : '1-Click Turbo Boost'}</span>
            </motion.button>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-4 py-2">
            <RingGauge
              value={telemetry?.ramUsedPct ?? 0}
              label="Memory"
              sublabel={
                telemetry ? `${telemetry.ramUsedGB} / ${telemetry.ramTotalGB} GB` : 'Reading...'
              }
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
              sublabel={
                telemetry ? `${telemetry.disk.freeGB} GB free` : 'Reading...'
              }
              color="#a78bfa"
            />
          </div>

          <AnimatePresence>
            {lastResult && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>
                      Turbo Boost Complete in {(lastResult.durationMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                  <div className="font-mono text-xs text-emerald-300">
                    RAM: {lastResult.beforeUsedGB} GB → {lastResult.afterUsedGB} GB (
                    {lastResult.freedRamMB} MB freed)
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
        </section>

        {/* Live Telemetry Stream & Hardware Spec Card */}
        <section className="col-span-12 lg:col-span-5 flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0F1318] p-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                Real-Time Load Stream
              </div>
              <span className="font-mono text-xs text-emerald-300">
                {telemetry ? `${telemetry.ramFreeGB} GB Free` : '--'}
              </span>
            </div>
            <LiveSparkline points={history} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/[0.07] pt-4 text-xs">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Cpu className="h-3.5 w-3.5 text-cyan-400" /> Processor
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-slate-200" title={telemetry?.cpuName}>
                {telemetry?.cpuName ?? 'Detecting...'}
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Clock className="h-3.5 w-3.5 text-amber-400" /> Uptime & Power
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-slate-200">
                {telemetry ? `${formatUptime(telemetry.uptimeSeconds)} · ${telemetry.activePowerPlan}` : '--'}
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <HardDrive className="h-3.5 w-3.5 text-violet-400" /> Commit / Cache
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-200">
                {telemetry ? `${telemetry.committedGB} / ${telemetry.commitLimitGB} GB` : '--'}
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> OS & Storage
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-slate-200">
                {telemetry ? `${telemetry.osName} · ${telemetry.disk.isSSD ? 'SSD' : 'HDD'}` : '--'}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Boost Checklist */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0F1318] p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">Turbo Boost Pipeline</h2>
          <span className="font-mono text-[11px] text-slate-400">
            Select actions executed on 1-Click Turbo
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {optionItems.map((item) => {
            const active = options[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleOpt(item.key)}
                className={`text-left rounded-lg border p-3 transition ${
                  active
                    ? 'border-emerald-500/40 bg-emerald-500/[0.08]'
                    : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-100">{item.title}</span>
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      active ? 'bg-emerald-400 shadow-[0_0_8px_#10b981]' : 'bg-slate-600'
                    }`}
                  />
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{item.desc}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
