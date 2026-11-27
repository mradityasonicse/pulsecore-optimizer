import React, { useMemo, useState } from 'react';
import { RefreshCw, Search, Scissors, SquareX, Shield } from 'lucide-react';
import type { ProcessCategory, ProcessGroupInfo } from '../../shared/types';
import { SpotlightCard } from './SpotlightCard';

interface ProcessManagerProps {
  processes: ProcessGroupInfo[];
  loading: boolean;
  onRefresh: () => void;
  onTrim: (name: string) => Promise<void>;
  onStop: (name: string) => Promise<void>;
}

const CATEGORY_BADGE: Record<ProcessCategory, string> = {
  bloat: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  browser: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  utility: 'border-slate-500/35 bg-slate-500/10 text-slate-300',
  dev: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
  system: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
};

export const ProcessManager: React.FC<ProcessManagerProps> = ({
  processes,
  loading,
  onRefresh,
  onTrim,
  onStop
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | ProcessCategory>('all');
  const [busyName, setBusyName] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return processes.filter((p) => {
      if (filter !== 'all' && p.category !== filter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [processes, query, filter]);

  const bloatTotalMB = useMemo(
    () => processes.filter((p) => p.category === 'bloat').reduce((acc, p) => acc + p.workingSetMB, 0),
    [processes]
  );

  return (
    <div className="space-y-4">
      <SpotlightCard className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search process or description..."
                className="w-64 rounded-lg border border-white/[0.08] bg-[#07090C] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500/50 focus:outline-none"
              />
            </div>

            {(['all', 'bloat', 'browser', 'utility', 'dev', 'system'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`rounded-lg px-2.5 py-1.5 text-xs capitalize transition ${
                  filter === cat
                    ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                    : 'border border-white/[0.06] bg-white/[0.03] text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            {bloatTotalMB > 0 && (
              <span className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 font-mono text-xs text-amber-300">
                Idle Bloat: {bloatTotalMB.toFixed(0)} MB
              </span>
            )}
            <button
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-slate-200 transition hover:bg-white/[0.08] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </SpotlightCard>

      <SpotlightCard className="overflow-hidden">
        <div className="max-h-[540px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-white/[0.08] bg-[#10151C]/95 backdrop-blur-md text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Process</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3 text-right">Instances</th>
                <th className="px-3 py-3 text-right">Working Set</th>
                <th className="px-3 py-3 text-right">Private</th>
                <th className="px-4 py-3 text-right">Safe Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filtered.map((proc) => {
                const isBusy = busyName === proc.name;
                return (
                  <tr key={proc.name} className="transition-colors hover:bg-white/[0.025]">
                    <td className="px-4 py-2.5">
                      <div className="font-mono font-medium text-slate-100">{proc.name}</div>
                      <div className="text-[11px] text-slate-500">{proc.description}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-medium uppercase ${
                          CATEGORY_BADGE[proc.category]
                        }`}
                      >
                        {proc.category}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-300">{proc.count}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-medium text-slate-100">
                      {proc.workingSetMB.toFixed(1)} MB
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-400">
                      {proc.privateMB.toFixed(1)} MB
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {proc.safeToTrim ? (
                          <button
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyName(proc.name);
                              try {
                                await onTrim(proc.name);
                              } finally {
                                setBusyName(null);
                              }
                            }}
                            title="Trim unused memory pages safely without closing app"
                            className="inline-flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-300 transition hover:bg-cyan-500/20 disabled:opacity-40"
                          >
                            <Scissors className="h-3 w-3" />
                            Trim
                          </button>
                        ) : null}

                        {proc.safeToStop ? (
                          <button
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyName(proc.name);
                              try {
                                await onStop(proc.name);
                              } finally {
                                setBusyName(null);
                              }
                            }}
                            title="Stop background process group"
                            className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
                          >
                            <SquareX className="h-3 w-3" />
                            Stop
                          </button>
                        ) : (
                          <span
                            title="Protected process — never terminated"
                            className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.02] px-2 py-1 text-[11px] text-slate-500"
                          >
                            <Shield className="h-3 w-3" />
                            Protected
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    {loading ? 'Scanning active Windows processes...' : 'No processes match your filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SpotlightCard>
    </div>
  );
};
