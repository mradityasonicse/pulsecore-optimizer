import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AnimatedNumber } from './AnimatedNumber';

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
  size = 118
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const strokeWidth = 8;
  const radius = (size - strokeWidth * 2) / 2;
  const outerTickR = size / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          {/* Calibration tick ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={outerTickR}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={1}
            strokeDasharray="2 5"
          />
          {/* Base track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth={strokeWidth}
          />
          {/* Active arc */}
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
            transition={{ type: 'spring', stiffness: 110, damping: 20 }}
            style={{ filter: `drop-shadow(0 0 8px ${color}55)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <AnimatedNumber value={clamped} decimals={0} suffix="%" className="text-xl font-semibold text-slate-50" />
        </div>
      </div>
      <div className="text-center">
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</div>
        <div className="mt-0.5 font-mono text-[11px] text-slate-300">{sublabel}</div>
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
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 420;
  const height = 124;
  const pad = 8;
  const data = points.length >= 2 ? points : [{ ramPct: 0, cpuPct: 0 }, { ramPct: 0, cpuPct: 0 }];
  const stepX = (width - pad * 2) / Math.max(1, data.length - 1);

  const getCoord = (idx: number, val: number) => ({
    x: pad + idx * stepX,
    y: height - pad - (Math.max(0, Math.min(100, val)) / 100) * (height - pad * 2)
  });

  const buildPath = (selector: (p: TelemetryPoint) => number): string =>
    data
      .map((pt, i) => {
        const { x, y } = getCoord(i, selector(pt));
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  const ramPath = buildPath((p) => p.ramPct);
  const cpuPath = buildPath((p) => p.cpuPct);
  const ramArea = `${ramPath} L ${width - pad} ${height - pad} L ${pad} ${height - pad} Z`;

  const activeIdx = hoverIdx !== null && hoverIdx < data.length ? hoverIdx : data.length - 1;
  const activePt = data[activeIdx];
  const ramDot = getCoord(activeIdx, activePt.ramPct);
  const cpuDot = getCoord(activeIdx, activePt.cpuPct);

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-32 overflow-visible cursor-crosshair"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          setHoverIdx(Math.round(relX * (data.length - 1)));
        }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="ramAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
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
        <path d={ramPath} fill="none" stroke="#10b981" strokeWidth="2.1" strokeLinejoin="round" />
        <path d={cpuPath} fill="none" stroke="#22d3ee" strokeWidth="1.6" strokeLinejoin="round" opacity="0.9" />

        {/* Interactive inspection hairline */}
        <line
          x1={ramDot.x}
          y1={pad}
          x2={ramDot.x}
          y2={height - pad}
          stroke="rgba(255,255,255,0.16)"
          strokeDasharray="2 3"
        />
        <circle cx={ramDot.x} cy={ramDot.y} r="3.5" fill="#10b981" stroke="#07090c" strokeWidth="1.5" />
        <circle cx={cpuDot.x} cy={cpuDot.y} r="3" fill="#22d3ee" stroke="#07090c" strokeWidth="1.5" />
      </svg>

      <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-slate-400">
        <div className="flex items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]" />
            RAM <strong className="text-slate-200">{activePt.ramPct.toFixed(1)}%</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_6px_#22d3ee]" />
            CPU <strong className="text-slate-200">{activePt.cpuPct.toFixed(0)}%</strong>
          </span>
        </div>
        <span className="text-slate-500">{hoverIdx !== null ? `Sample #${activeIdx + 1}` : '2.5s telemetry'}</span>
      </div>
    </div>
  );
};
