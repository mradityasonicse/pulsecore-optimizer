import React from 'react';
import { Gauge, Sparkles, Globe, HardDriveUpload, Lock } from 'lucide-react';
import type { TweakState } from '../../shared/types';

interface TweaksPanelProps {
  state: TweakState | null;
  isAdmin: boolean;
  onSetPowerPlan: (guid: string) => Promise<void>;
  onSetVisualFx: (mode: 'quality' | 'performance') => Promise<void>;
  onSetDns: (preset: 'isp' | 'cloudflare' | 'google' | 'quad9') => Promise<void>;
  onSsdTrim: () => Promise<void>;
}

export const TweaksPanel: React.FC<TweaksPanelProps> = ({
  state,
  isAdmin,
  onSetPowerPlan,
  onSetVisualFx,
  onSetDns,
  onSsdTrim
}) => {
  const dnsOptions: Array<{ id: 'isp' | 'cloudflare' | 'google' | 'quad9'; name: string; ips: string }> = [
    { id: 'isp', name: 'ISP Automatic', ips: 'DHCP Default' },
    { id: 'cloudflare', name: 'Cloudflare', ips: '1.1.1.1 / 1.0.0.1' },
    { id: 'google', name: 'Google DNS', ips: '8.8.8.8 / 8.8.4.4' },
    { id: 'quad9', name: 'Quad9 Security', ips: '9.9.9.9 / 149.112.112.112' }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Power Plan */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0F1318] p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Gauge className="h-4 w-4 text-emerald-400" />
          Windows Power Plan
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Controls CPU frequency scaling and boost aggressiveness.
        </p>
        <div className="mt-4 space-y-2">
          {(state?.powerPlans ?? []).map((plan) => (
            <button
              key={plan.guid}
              onClick={() => void onSetPowerPlan(plan.guid)}
              className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs transition ${
                plan.isActive
                  ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
                  : 'border-white/[0.08] bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]'
              }`}
            >
              <span className="font-medium">{plan.name}</span>
              <span className="font-mono text-[10px] text-slate-400">
                {plan.isActive ? 'ACTIVE' : 'Select'}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Visual Effects */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0F1318] p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          UI Animation & Visual Effects
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Disable sluggish window maximize/minimize fades for instant UI responsiveness.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            onClick={() => void onSetVisualFx('performance')}
            className={`rounded-lg border p-3.5 text-left transition ${
              state?.visualFxMode === 'performance'
                ? 'border-emerald-500/45 bg-emerald-500/10'
                : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
            }`}
          >
            <div className="text-xs font-semibold text-white">Max Responsiveness</div>
            <div className="mt-1 text-[11px] text-slate-400">Best for speed & low-end PCs</div>
          </button>
          <button
            onClick={() => void onSetVisualFx('quality')}
            className={`rounded-lg border p-3.5 text-left transition ${
              state?.visualFxMode === 'quality'
                ? 'border-emerald-500/45 bg-emerald-500/10'
                : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
            }`}
          >
            <div className="text-xs font-semibold text-white">Best Appearance</div>
            <div className="mt-1 text-[11px] text-slate-400">Standard Windows animations</div>
          </button>
        </div>

        <div className="mt-5 border-t border-white/[0.07] pt-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <HardDriveUpload className="h-4 w-4 text-violet-400" />
                SSD TRIM Optimization
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Runs native Windows <code className="text-slate-300">Optimize-Volume -ReTrim</code> on C:
              </p>
            </div>
            <button
              onClick={() => void onSsdTrim()}
              disabled={!isAdmin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-500/10 px-3.5 py-2 text-xs font-medium text-violet-200 transition hover:bg-violet-500/20 disabled:opacity-45"
            >
              {!isAdmin && <Lock className="h-3.5 w-3.5" />}
              Run TRIM
            </button>
          </div>
        </div>
      </section>

      {/* Fast DNS */}
      <section className="lg:col-span-2 rounded-xl border border-white/[0.08] bg-[#0F1318] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Globe className="h-4 w-4 text-emerald-400" />
              Fast DNS Resolver ({state?.dns.interfaceAlias || 'Active Adapter'})
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Current DNS: <span className="font-mono text-slate-200">{state?.dns.servers.join(', ') || 'ISP Automatic'}</span>
            </p>
          </div>
          {!isAdmin && (
            <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-300">
              <Lock className="h-3 w-3" /> Requires Admin to apply
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
          {dnsOptions.map((opt) => {
            const active = state?.dns.preset === opt.id;
            return (
              <button
                key={opt.id}
                disabled={!isAdmin}
                onClick={() => void onSetDns(opt.id)}
                className={`rounded-lg border p-3 text-left transition disabled:opacity-50 ${
                  active
                    ? 'border-emerald-500/45 bg-emerald-500/10'
                    : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
                }`}
              >
                <div className="text-xs font-semibold text-white">{opt.name}</div>
                <div className="mt-1 font-mono text-[11px] text-slate-400">{opt.ips}</div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
