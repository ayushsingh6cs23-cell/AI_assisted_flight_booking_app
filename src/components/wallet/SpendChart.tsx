"use client";

import { useState } from "react";
import { inr } from "@/lib/format";

type Month = { key: string; label: string; spent: number; refunded: number };

const SERIES = [
  { key: "spent", label: "Spent", color: "#E5484D" },
  { key: "refunded", label: "Refunded", color: "#0770E3" },
] as const;

/** Grouped bars (spent vs refunded) for the last 6 months. Plain SVG with a hover tooltip. */
export function SpendChart({ months }: { months: Month[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 560;
  const H = 200;
  const pad = { l: 44, r: 8, t: 12, b: 26 };
  const max = Math.max(1000, ...months.flatMap((m) => [m.spent, m.refunded]));
  const step = niceStep(max / 3);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const slot = plotW / months.length;
  const barW = Math.min(18, slot / 3.2);
  const y = (v: number) => pad.t + plotH - (v / top) * plotH;
  const empty = months.every((m) => m.spent === 0 && m.refunded === 0);

  return (
    <div>
      <div className="mb-2 flex items-center gap-4 text-xs text-muted">
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} /> {s.label}
          </span>
        ))}
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Monthly spending and refunds for the last six months">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#E6E8EC" strokeWidth={1} />
              <text x={pad.l - 8} y={y(t) + 3} textAnchor="end" fontSize="10" fill="#68707D">
                {t >= 1000 ? `${t / 1000}k` : t}
              </text>
            </g>
          ))}
          {months.map((m, i) => {
            const cx = pad.l + slot * i + slot / 2;
            return (
              <g key={m.key} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                {/* hit target bigger than the marks */}
                <rect x={pad.l + slot * i} y={pad.t} width={slot} height={plotH} fill={hover === i ? "#F7F8FA" : "transparent"} />
                {SERIES.map((s, si) => {
                  const v = m[s.key];
                  const x = cx - barW - 1 + si * (barW + 2); // 2px gap between the pair
                  const h = Math.max(0, y(0) - y(v));
                  return v > 0 ? <path key={s.key} d={roundedTop(x, y(v), barW, h, 4)} fill={s.color} /> : null;
                })}
                <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill={hover === i ? "#05203C" : "#68707D"} fontWeight={hover === i ? 600 : 400}>
                  {m.label}
                </text>
              </g>
            );
          })}
          <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#C9CDD4" strokeWidth={1} />
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-lift"
            style={{ left: `${((pad.l + slot * hover + slot / 2) / W) * 100}%` }}
          >
            <p className="mb-1 font-semibold text-navy">{months[hover].label}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="flex items-center gap-2 text-navy">
                <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
                {s.label}: <b>{inr(months[hover][s.key])}</b>
              </p>
            ))}
          </div>
        )}
        {empty && <p className="absolute inset-0 grid place-items-center text-sm text-muted">No spending in the last 6 months</p>}
      </div>
    </div>
  );
}

function niceStep(raw: number) {
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

/** Bar with 4px rounded top corners, square at the baseline. */
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}
