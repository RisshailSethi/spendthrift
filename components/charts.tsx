"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SERIES_COLORS } from "@/lib/chart-colors";
const INK_PRIMARY = "#0b0b0b";
const INK_SECONDARY = "#52514e";
const INK_MUTED = "#898781";
const GRID = "#e1e0d9";
const AXIS = "#c3c2b7";

export interface LineSeries {
  key: string;
  label: string;
  color: string;
  points: { x: string; y: number | null }[];
}

function useWidth<T extends HTMLElement>(fallback = 320) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return;
    const el = ref.current;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setWidth(Math.round(w));
    });
    ro.observe(el);
    setWidth(Math.round(el.getBoundingClientRect().width) || fallback);
    return () => ro.disconnect();
  }, [fallback]);
  return [ref, width] as const;
}

function niceStep(range: number, count: number) {
  const raw = range / Math.max(1, count);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return step * mag;
}

function niceDomain(min: number, max: number, count = 4): { lo: number; hi: number; ticks: number[] } {
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const step = niceStep(max - min, count);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(6)));
  return { lo, hi, ticks };
}

const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

function shortDate(iso: string) {
  return new Date(toMs(iso)).toLocaleDateString("en-CA", { month: "short", year: "numeric", timeZone: "UTC" });
}

function longDate(iso: string) {
  return new Date(toMs(iso)).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

type ValueFormat = "number" | "currency";

function formatter(kind: ValueFormat) {
  if (kind === "currency") {
    const f = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
    return (n: number) => f.format(n);
  }
  return (n: number) => n.toLocaleString("en-CA");
}

export function LineChart({
  series,
  height = 240,
  format = "number",
  area = false,
  ariaLabel,
  minY,
}: {
  series: LineSeries[];
  height?: number;
  format?: ValueFormat;
  area?: boolean;
  ariaLabel: string;
  /** Force the y-axis to include this value (e.g. 0 for currency). */
  minY?: number;
}) {
  const yFormat = formatter(format);
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const xs = useMemo(() => {
    const set = new Set<string>();
    series.forEach((s) => s.points.forEach((p) => p.y !== null && set.add(p.x)));
    return [...set].sort();
  }, [series]);

  const values = series.flatMap((s) => s.points.map((p) => p.y).filter((v): v is number => v !== null));
  if (!xs.length || !values.length) return null;

  const multi = series.length > 1;
  const margin = { top: 14, right: multi ? 104 : 64, bottom: 28, left: 52 };
  const innerW = Math.max(40, width - margin.left - margin.right);
  const innerH = height - margin.top - margin.bottom;

  const dataMin = Math.min(...values, minY ?? Infinity);
  const dataMax = Math.max(...values);
  const { lo, hi, ticks } = niceDomain(dataMin, dataMax, 4);

  const t0 = toMs(xs[0]);
  const t1 = toMs(xs[xs.length - 1]);
  const xPos = (iso: string) => margin.left + (t1 === t0 ? innerW / 2 : ((toMs(iso) - t0) / (t1 - t0)) * innerW);
  const yPos = (v: number) => margin.top + innerH - ((v - lo) / (hi - lo || 1)) * innerH;

  const xTickCount = Math.min(xs.length, Math.max(2, Math.floor(innerW / 110)));
  const xTicks =
    xs.length <= xTickCount
      ? xs
      : Array.from({ length: xTickCount }, (_, i) => xs[Math.round((i * (xs.length - 1)) / (xTickCount - 1))]);

  const paths = series.map((s) => {
    const pts = s.points.filter((p): p is { x: string; y: number } => p.y !== null).sort((a, b) => a.x.localeCompare(b.x));
    const d = pts.map((p, i) => `${i ? "L" : "M"}${xPos(p.x).toFixed(1)},${yPos(p.y).toFixed(1)}`).join(" ");
    const areaD =
      pts.length > 1
        ? `${d} L${xPos(pts[pts.length - 1].x).toFixed(1)},${yPos(lo)} L${xPos(pts[0].x).toFixed(1)},${yPos(lo)} Z`
        : "";
    return { s, pts, d, areaD, last: pts[pts.length - 1] };
  });

  // Direct end labels only when they don't collide; otherwise the legend carries identity.
  const ends = paths.filter((p) => p.last).map((p) => yPos(p.last.y));
  const labelsFit = ends.every((y, i) => ends.every((y2, j) => i === j || Math.abs(y - y2) >= 16));

  const activeX = active !== null ? xs[active] : null;

  function handleMove(clientX: number, rect: DOMRect) {
    const x = (clientX - rect.left) * (rect.width ? width / rect.width : 1);
    let best = 0;
    let bestDist = Infinity;
    xs.forEach((iso, i) => {
      const dist = Math.abs(xPos(iso) - x);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    setActive(best);
  }

  const tooltipLeft = activeX ? Math.min(Math.max(xPos(activeX) + 12, 0), width - 180) : 0;

  return (
    <div ref={wrapRef} className="relative w-full min-w-0 select-none">
      {multi && (
        <div className="mb-3 flex flex-wrap gap-4 text-xs text-stone-600">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", height: "auto", maxHeight: height }}
        role="img"
        aria-label={ariaLabel}
        tabIndex={0}
        className="block overflow-visible outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
        onPointerMove={(e) => handleMove(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
        onFocus={() => setActive(xs.length - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? xs.length - 1) - 1));
          if (e.key === "ArrowRight") setActive((a) => Math.min(xs.length - 1, (a ?? 0) + 1));
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={margin.left} x2={margin.left + innerW} y1={yPos(t)} y2={yPos(t)} stroke={t === lo ? AXIS : GRID} strokeWidth={1} />
            <text x={margin.left - 8} y={yPos(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={INK_MUTED} className="tabular">
              {yFormat(t)}
            </text>
          </g>
        ))}
        {xTicks.map((iso, i) => (
          <text
            key={`${iso}-${i}`}
            x={xPos(iso)}
            y={height - 8}
            textAnchor={xTicks.length === 1 ? "middle" : i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle"}
            fontSize={11}
            fill={INK_MUTED}
          >
            {shortDate(iso)}
          </text>
        ))}

        {paths.map(({ s, areaD }) =>
          area && areaD ? <path key={`a-${s.key}`} d={areaD} fill={s.color} fillOpacity={0.1} stroke="none" /> : null
        )}
        {paths.map(({ s, d, pts }) =>
          pts.length > 1 ? (
            <path key={s.key} d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ) : null
        )}

        {activeX && (
          <line x1={xPos(activeX)} x2={xPos(activeX)} y1={margin.top} y2={margin.top + innerH} stroke={AXIS} strokeWidth={1} />
        )}

        {paths.map(({ s, last }) =>
          last ? (
            <g key={`end-${s.key}`}>
              <circle cx={xPos(last.x)} cy={yPos(last.y)} r={4} fill={s.color} stroke="#ffffff" strokeWidth={2} />
              {labelsFit && (
                <text x={xPos(last.x) + 9} y={yPos(last.y)} dy="0.32em" fontSize={11} fill={INK_SECONDARY}>
                  {multi ? `${s.label} ` : ""}
                  <tspan fontWeight={600} fill={INK_PRIMARY}>
                    {yFormat(last.y)}
                  </tspan>
                </text>
              )}
            </g>
          ) : null
        )}

        {activeX &&
          paths.map(({ s, pts }) => {
            const p = pts.find((pt) => pt.x === activeX);
            return p ? (
              <circle key={`h-${s.key}`} cx={xPos(p.x)} cy={yPos(p.y)} r={4.5} fill={s.color} stroke="#ffffff" strokeWidth={2} />
            ) : null;
          })}
      </svg>

      {activeX && (
        <div
          className="pointer-events-none absolute z-10 min-w-[150px] rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs shadow-lift"
          style={{ left: tooltipLeft, top: multi ? 36 : 8 }}
        >
          <p className="mb-1 text-stone-500">{longDate(activeX)}</p>
          {paths.map(({ s, pts }) => {
            const p = pts.find((pt) => pt.x === activeX);
            return (
              <p key={s.key} className="flex items-center gap-2">
                <span className="inline-block h-0.5 w-3 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="font-semibold text-stone-900 tabular">{p ? yFormat(p.y) : "—"}</span>
                <span className="text-stone-500">{s.label}</span>
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Horizontal bars for one measure across categories, value printed at the bar's tip. */
export function BarList({
  rows,
  format: formatKind = "number",
  color = SERIES_COLORS[0],
}: {
  rows: { label: string; value: number; sub?: string }[];
  format?: ValueFormat;
  color?: string;
}) {
  const format = formatter(formatKind);
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li
          key={r.label}
          className="grid grid-cols-[minmax(84px,30%)_1fr] items-center gap-3"
          onPointerEnter={() => setHover(i)}
          onPointerLeave={() => setHover(null)}
          tabIndex={0}
          onFocus={() => setHover(i)}
          onBlur={() => setHover(null)}
          aria-label={`${r.label}: ${format(r.value)}`}
        >
          <span className="truncate text-sm text-stone-700" title={r.label}>
            {r.label}
          </span>
          <span className="flex items-center gap-2">
            <span
              className="h-3 rounded-r-[4px] transition-opacity"
              style={{
                width: `${Math.max(2, (r.value / max) * 78)}%`,
                backgroundColor: color,
                opacity: hover === null || hover === i ? 1 : 0.45,
              }}
            />
            <span className="whitespace-nowrap text-xs font-medium text-stone-900 tabular">
              {format(r.value)}
              {r.sub && <span className="ml-1 font-normal text-stone-500">{r.sub}</span>}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
