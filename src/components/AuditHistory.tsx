import React from 'react';
import { Trash2, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import type { AuditLogEntry } from '../../shared/types';
import { SpotlightCard } from './SpotlightCard';

interface AuditHistoryProps {
  entries: AuditLogEntry[];
  onClear: () => Promise<void>;
}

export const AuditHistory: React.FC<AuditHistoryProps> = ({ entries, onClear }) => {
  return (
    <div className="space-y-4">
      <SpotlightCard className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Optimization Audit Log</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Complete transparent record of every action executed on this machine.
            </p>
          </div>
          <button
            onClick={() => void onClear()}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/[0.08] disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Log
          </button>
        </div>
      </SpotlightCard>

      <SpotlightCard className="overflow-hidden">
        <div className="max-h-[540px] overflow-y-auto divide-y divide-white/[0.06]">
          {entries.map((entry) => (
            <div key={entry.id} className="flex items-start justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-white/[0.02]">
              <div className="flex items-start gap-3">
                {entry.status === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : entry.status === 'partial' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                )}
                <div>
                  <div className="text-xs font-semibold text-slate-100">{entry.action}</div>
                  <div className="mt-0.5 text-xs text-slate-400">{entry.summary}</div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono text-[11px] text-slate-500">
                  {new Date(entry.timestamp).toLocaleString()}
                </div>
                <div className="mt-1 flex justify-end gap-2 font-mono text-[11px]">
                  {entry.ramFreedMB !== undefined && entry.ramFreedMB > 0 && (
                    <span className="text-emerald-300">+{entry.ramFreedMB} MB RAM</span>
                  )}
                  {entry.diskFreedMB !== undefined && entry.diskFreedMB > 0 && (
                    <span className="text-cyan-300">+{entry.diskFreedMB} MB Disk</span>
                  )}
                </div>
              </div>
            </div>
          ))}
          {entries.length === 0 && (
            <div className="px-5 py-12 text-center text-xs text-slate-500">
              No optimization actions recorded yet. Run 1-Click Turbo Boost or Junk Cleaner to start.
            </div>
          )}
        </div>
      </SpotlightCard>
    </div>
  );
};
