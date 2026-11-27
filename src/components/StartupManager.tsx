import React from 'react';
import { RefreshCw, Power, Lock } from 'lucide-react';
import type { StartupEntry } from '../../shared/types';
import { SpotlightCard } from './SpotlightCard';

interface StartupManagerProps {
  items: StartupEntry[];
  loading: boolean;
  isAdmin: boolean;
  onRefresh: () => void;
  onToggle: (id: string, enable: boolean) => Promise<void>;
}

export const StartupManager: React.FC<StartupManagerProps> = ({
  items,
  loading,
  isAdmin,
  onRefresh,
  onToggle
}) => {
  return (
    <div className="space-y-4">
      <SpotlightCard className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Startup & Auto-Launch Control</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Disabling a startup entry backs up its registry value so you can restore it in 1 click anytime.
            </p>
          </div>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-slate-200 transition hover:bg-white/[0.08]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </SpotlightCard>

      <SpotlightCard className="overflow-hidden">
        <div className="max-h-[540px] overflow-y-auto divide-y divide-white/[0.06]">
          {items.map((item) => {
            const needsAdmin = item.hive === 'HKLM' && !isAdmin;
            return (
              <div key={item.id} className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-white/[0.025]">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-medium text-slate-100">{item.name}</span>
                    <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                      {item.hive}
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                        item.impact === 'High'
                          ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                          : item.impact === 'Low'
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          : 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300'
                      }`}
                    >
                      {item.impact} Impact
                    </span>
                  </div>
                  <div className="mt-1 truncate font-mono text-[11px] text-slate-500" title={item.command}>
                    {item.command}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{item.note}</div>
                </div>

                <button
                  onClick={() => void onToggle(item.id, !item.enabled)}
                  disabled={needsAdmin}
                  title={needsAdmin ? 'Click "Run as Admin" in titlebar to modify HKLM startup items' : ''}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    needsAdmin
                      ? 'border-white/[0.06] bg-white/[0.02] text-slate-500 cursor-not-allowed'
                      : item.enabled
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                      : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
                  }`}
                >
                  {needsAdmin ? <Lock className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
                  <span>{item.enabled ? 'Enabled' : 'Disabled'}</span>
                </button>
              </div>
            );
          })}

          {items.length === 0 && (
            <div className="px-5 py-12 text-center text-xs text-slate-500">
              {loading ? 'Reading Windows Startup Registry...' : 'No startup items found.'}
            </div>
          )}
        </div>
      </SpotlightCard>
    </div>
  );
};
