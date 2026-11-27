import React, { useMemo, useState } from 'react';
import { Trash2, SearchCode, ShieldCheck, Lock } from 'lucide-react';
import type { JunkScanItem } from '../../shared/types';

interface JunkCleanerProps {
  items: JunkScanItem[];
  scanning: boolean;
  cleaning: boolean;
  isAdmin: boolean;
  onScan: () => void;
  onClean: (ids: JunkScanItem['id'][]) => Promise<void>;
}

export const JunkCleaner: React.FC<JunkCleanerProps> = ({
  items,
  scanning,
  cleaning,
  isAdmin,
  onScan,
  onClean
}) => {
  const [selected, setSelected] = useState<Set<JunkScanItem['id']>>(
    new Set(['user-temp', 'browser-cache'])
  );

  const toggle = (id: JunkScanItem['id']) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalScannableMB = useMemo(
    () => items.reduce((sum, item) => sum + item.sizeMB, 0),
    [items]
  );

  const selectedMB = useMemo(
    () => items.filter((i) => selected.has(i.id)).reduce((sum, item) => sum + item.sizeMB, 0),
    [items, selected]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#0F1318] p-5">
        <div>
          <h2 className="text-base font-semibold text-white">Deep Disk & Cache Cleaner</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Targets temporary build/installer junk and browser asset caches. Never touches Documents, Skills, Passwords, or Bookmarks.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={onScan}
            disabled={scanning || cleaning}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.08] disabled:opacity-50"
          >
            <SearchCode className={`h-4 w-4 text-cyan-400 ${scanning ? 'animate-pulse' : ''}`} />
            {scanning ? 'Scanning Disk...' : 'Scan Junk'}
          </button>

          <button
            onClick={() => void onClean(Array.from(selected))}
            disabled={cleaning || scanning || selected.size === 0 || items.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {cleaning ? 'Cleaning...' : `Clean Selected (${selectedMB.toFixed(1)} MB)`}
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#0F1318]/60 p-12 text-center">
          <SearchCode className="mx-auto h-8 w-8 text-slate-500" />
          <div className="mt-3 text-sm font-medium text-slate-200">
            {scanning ? 'Scanning safe Windows cache folders...' : 'Click "Scan Junk" to inspect reclaimable disk space'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Zero blind deletion — you preview exact MB and file counts first.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1 font-mono text-xs text-slate-400">
            <span>Total Reclaimable Found: {totalScannableMB.toFixed(1)} MB</span>
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" /> Safe paths verified
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {items.map((item) => {
              const isChecked = selected.has(item.id);
              const adminLocked = item.requiresAdmin && !isAdmin;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggle(item.id)}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition ${
                    isChecked
                      ? 'border-emerald-500/40 bg-emerald-500/[0.07]'
                      : 'border-white/[0.08] bg-[#0F1318] hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-100">{item.label}</span>
                      {adminLocked && (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                          <Lock className="h-2.5 w-2.5" /> Admin
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">{item.description}</p>
                    <div className="font-mono text-[11px] text-slate-500">
                      {item.fileCount.toLocaleString()} files
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-semibold text-emerald-300">
                      {item.sizeMB.toFixed(1)} MB
                    </div>
                    <div className="mt-2 inline-flex h-4 w-4 items-center justify-center rounded border border-white/20">
                      {isChecked && <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
