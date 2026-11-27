import React from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
  Minus,
  Square,
  X,
  History,
  Pin,
  PinOff
} from 'lucide-react';

interface TitleBarProps {
  isAdmin: boolean;
  hostname: string;
  soundEnabled: boolean;
  alwaysOnTop: boolean;
  onToggleSound: () => void;
  onTogglePin: () => void;
  onElevate: () => void;
  onCreateRestorePoint: () => void;
  busyAction: string | null;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  isAdmin,
  hostname,
  soundEnabled,
  alwaysOnTop,
  onToggleSound,
  onTogglePin,
  onElevate,
  onCreateRestorePoint,
  busyAction
}) => {
  return (
    <header className="app-drag relative z-20 flex h-12 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#090C10]/85 px-4 backdrop-blur-md select-none">
      <div className="flex items-center gap-3">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#10b981]" />
        </div>
        <div className="flex items-baseline gap-2.5">
          <span className="font-display text-sm font-semibold tracking-tight text-white">PulseCore</span>
          <span className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            v1.0.0
          </span>
          {hostname && <span className="font-mono text-[11px] text-slate-500">{hostname}</span>}
        </div>
      </div>

      <div className="app-no-drag flex items-center gap-1.5">
        <button
          onClick={onTogglePin}
          title={alwaysOnTop ? 'Unpin window from top' : 'Pin window Always-on-Top'}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
            alwaysOnTop
              ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
              : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white'
          }`}
        >
          {alwaysOnTop ? <Pin className="h-3.5 w-3.5 text-cyan-300" /> : <PinOff className="h-3.5 w-3.5 text-slate-400" />}
          <span>{alwaysOnTop ? 'Pinned' : 'Pin Top'}</span>
        </button>

        <button
          onClick={onCreateRestorePoint}
          disabled={busyAction !== null}
          title="Create a Windows System Restore Point before making deep tweaks"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/[0.07] hover:text-white disabled:opacity-50"
        >
          <History className="h-3.5 w-3.5 text-emerald-400" />
          <span>{busyAction === 'restore-point' ? 'Creating...' : 'Restore Point'}</span>
        </button>

        {isAdmin ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin
          </span>
        ) : (
          <button
            onClick={onElevate}
            title="Relaunch as Administrator for deep system tweaks (DNS, SSD TRIM, WU Cache)"
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Run as Admin
          </button>
        )}

        <button
          onClick={onToggleSound}
          title={soundEnabled ? 'Mute UI haptics' : 'Enable UI haptics'}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-100"
        >
          {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>

        <div className="ml-1 flex items-center border-l border-white/[0.08] pl-2">
          <button
            onClick={() => void window.pulseCore.windowControl('minimize')}
            className="flex h-7 w-8 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            aria-label="Minimize"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => void window.pulseCore.windowControl('maximize')}
            className="flex h-7 w-8 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            aria-label="Maximize"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            onClick={() => void window.pulseCore.windowControl('close')}
            className="flex h-7 w-8 items-center justify-center rounded-md text-slate-400 transition hover:bg-red-500/20 hover:text-red-300"
            aria-label="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
