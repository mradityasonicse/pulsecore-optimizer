import React from 'react';
import { motion } from 'framer-motion';

interface RingGaugeProps {
  value: number;
  label: string;
  sublabel: string;
  color?: string;
  size?: number;
}

export const RingGauge: React.FC<RingGaugeProps> = ({
  value,
  label,
  sublabel,
  color = '#10b981',
  size = 112
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-xl font-semibold tracking-tight text-slate-100">
            {clamped.toFixed(0)}%
          </span>
        </div>
      </div>
      <div className="text-center">
        <div className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</div>
        <div className="font-mono text-xs text-slate-300">{sublabel}</div>
      </div>
    </div>
  );
};

export interface TelemetryPoint {
  ramPct: number;
  cpuPct: number;
}

interface LiveSparklineProps {
  points: TelemetryPoint[];
}

export const LiveSparkline: React.FC<LiveSparklineProps> = ({ points }) => {
  const width = 420;
  const height = 116;
  const pad = 6;
  const data = points.length >= 2 ? points : [{ ramPct: 0, cpuPct: 0 }, { ramPct: 0, cpuPct: 0 }];

  const buildPath = (selector: (p: TelemetryPoint) => number): string => {
    const stepX = (width - pad * 2) / Math.max(1, data.length - 1);
    return data
      .map((pt, i) => {
        const x = pad + i * stepX;
        const y = height - pad - (Math.max(0, Math.min(100, selector(pt))) / 100) * (height - pad * 2);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const ramPath = buildPath((p) => p.ramPct);
  const cpuPath = buildPath((p) => p.cpuPct);
  const ramArea = `${ramPath} L ${width - pad} ${height - pad} L ${pad} ${height - pad} Z`;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-28 overflow-visible">
        <defs>
          <linearGradient id="ramAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {[25, 50, 75].map((pct) => {
          const y = height - pad - (pct / 100) * (height - pad * 2);
          return (
            <line
              key={pct}
              x1={pad}
              y1={y}
              x2={width - pad}
              y2={y}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 4"
            />
          );
        })}
        <path d={ramArea} fill="url(#ramAreaGrad)" />
        <path d={ramPath} fill="none" stroke="#10b981" strokeWidth="2" strokeLinejoin="round" />
        <path d={cpuPath} fill="none" stroke="#22d3ee" strokeWidth="1.6" strokeLinejoin="round" opacity="0.85" />
      </svg>
      <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-slate-400">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> RAM %
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyan-400" /> CPU %
          </span>
        </div>
        <span>Live 2.5s stream</span>
      </div>
    </div>
  );
};
