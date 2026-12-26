"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { TrendPoint } from "@/lib/analytics";
import { formatDay, formatDays, formatNumber } from "@/lib/admin-format";
import { cn } from "@/lib/utils";

/** Rounds the axis up to a clean value with 4 even steps (0 / 5 / 10 / 15 / 20). */
function niceScale(max: number) {
  if (max <= 4) return { top: 4, step: 1 };
  const raw = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw && Number.isInteger(s)) ?? Math.ceil(raw);
  return { top: step * 4, step };
}

const METRICS = {
  views: { label: "Views", previous: "previousViews" },
  visitors: { label: "Visitors", previous: "previousVisitors" },
} as const;

/**
 * Views or visitors over time, with the period before as a grey line. Hover, touch
 * or arrow keys read single points; the table under it carries every value.
 */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const [metric, setMetric] = useState<keyof typeof METRICS>("views");
  const [active, setActive] = useState<number | null>(null);

  const { previous } = METRICS[metric];
  const last = points.length - 1;
  const values = points.map((point) => point[metric]);
  const earlier = points.map((point) => point[previous]);
  const hasEarlier = earlier.some(Boolean);
  const { top, step } = niceScale(Math.max(...values, ...earlier));
  const x = (i: number) => (i / last) * 100;
  const y = (value: number) => 100 - (value / top) * 100;
  const path = (list: number[]) => list.map((value, i) => `${i ? "L" : "M"}${x(i).toFixed(2)},${y(value).toFixed(2)}`).join("");
  const best = Math.max(...values);
  const peak = best > 0 ? values.indexOf(best) : -1;
  const labelEvery = Math.max(1, Math.ceil(points.length / 7));
  const current = active === null ? null : points[active];

  function onPointer(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    setActive(Math.min(last, Math.max(0, Math.round(((event.clientX - rect.left) / rect.width) * last))));
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = active ?? last;
    const moves: Record<string, number> = {
      ArrowLeft: Math.max(0, index - 1),
      ArrowRight: Math.min(last, index + 1),
      Home: 0,
      End: last,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    setActive(moves[event.key]);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex gap-2" role="group" aria-label="Metric">
          {(Object.keys(METRICS) as (keyof typeof METRICS)[]).map((key) => (
            <button key={key} type="button" className="key small" aria-pressed={metric === key} onClick={() => setMetric(key)}>
              {METRICS[key].label}
            </button>
          ))}
        </div>
        {hasEarlier && (
          <p className="flex flex-wrap gap-x-5 text-[14px] text-muted">
            <span className="flex items-center gap-2">
              <i aria-hidden className="h-0.5 w-5 rounded-full bg-accent" /> This period
            </span>
            <span className="flex items-center gap-2">
              <i aria-hidden className="h-0.5 w-5 rounded-full bg-[#7d776d]" /> Period before
            </span>
          </p>
        )}
      </div>

      <div className="relative mt-7 h-[250px] pl-11">
        {Array.from({ length: 5 }, (_, i) => i * step).map((tick) => (
          <div key={tick} className="absolute left-11 right-0 border-t border-line/60" style={{ bottom: `${(tick / top) * 100}%` }}>
            <span className="absolute -left-11 -translate-y-1/2 text-[13px] tabular-nums text-faint">{formatNumber(tick)}</span>
          </div>
        ))}
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${METRICS[metric].label} over time`}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={active ?? last}
          aria-valuetext={`${formatDays(points[active ?? last].from, points[active ?? last].to)}: ${formatNumber(values[active ?? last])}`}
          onKeyDown={onKeyDown}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          className="relative h-full touch-pan-y"
        >
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {hasEarlier && (
              <path d={path(earlier)} fill="none" stroke="#7d776d" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            )}
            <path d={`${path(values)}L100,100L0,100Z`} fill="var(--accent)" opacity="0.12" />
            <path d={path(values)} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>

          {peak >= 0 && active === null && (
            <span className="pointer-events-none absolute" style={{ left: `${x(peak)}%`, top: `${y(best)}%` }}>
              <Dot />
              <span
                className={cn(
                  "absolute bottom-2 whitespace-nowrap text-[14px] font-semibold",
                  peak < last * 0.1 ? "left-0" : peak > last * 0.9 ? "right-0" : "-translate-x-1/2",
                )}
              >
                {formatNumber(best)}
              </span>
            </span>
          )}

          {current && active !== null && (
            <span className="pointer-events-none absolute inset-y-0" style={{ left: `${x(active)}%` }}>
              <span className="absolute inset-y-0 border-l border-line-strong" />
              {hasEarlier && (
                <span className="absolute" style={{ top: `${y(earlier[active])}%` }}>
                  <Dot className="bg-[#7d776d]" />
                </span>
              )}
              <span className="absolute" style={{ top: `${y(values[active])}%` }}>
                <Dot />
              </span>
              <span
                className={cn(
                  "absolute top-0 z-10 w-max rounded-md bg-fg px-3 py-2 text-canvas",
                  active > last / 2 ? "right-3" : "left-3",
                )}
              >
                <span className="block text-[14px]">{formatDays(current.from, current.to)}</span>
                <span className="mt-1 flex items-center gap-2">
                  <i className="h-0.5 w-3 bg-[#d93c2f]" />
                  <strong className="font-bold">{formatNumber(values[active])}</strong> {METRICS[metric].label.toLowerCase()}
                </span>
                {hasEarlier && (
                  <span className="flex items-center gap-2 text-[14px]">
                    <i className="h-0.5 w-3 bg-[#7d776d]" />
                    <strong className="font-bold">{formatNumber(earlier[active])}</strong> in the period before
                  </span>
                )}
              </span>
            </span>
          )}
        </div>
      </div>

      <div aria-hidden className="relative ml-11 mt-2 h-5 text-[13px] text-faint">
        {points.map((point, i) =>
          (last - i) % labelEvery === 0 ? (
            <span
              key={point.from}
              className={cn(
                "absolute whitespace-nowrap",
                i === last ? "-translate-x-full" : i > 0 && "-translate-x-1/2",
                Math.round((last - i) / labelEvery) % 2 === 1 && "max-sm:hidden",
              )}
              style={{ left: `${x(i)}%` }}
            >
              {formatDay(point.from)}
            </span>
          ) : null,
        )}
      </div>

      <details className="mt-4">
        <summary className="w-fit cursor-pointer text-[15px] text-muted hover:text-fg">Show as table</summary>
        <div className="mt-3 max-h-72 overflow-auto rounded-md border border-line">
          <table className="w-full min-w-[520px] text-left">
            <thead className="sticky top-0 bg-tile text-[14px] text-muted">
              <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:font-medium [&>th:not(:first-child)]:text-right">
                <th>{points[0].from === points[0].to ? "Day" : "Week"}</th>
                <th>Views</th>
                <th>Period before</th>
                <th>Visitors</th>
                <th>Period before</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {[...points].reverse().map((point) => (
                <tr key={point.from} className="border-t border-line [&>td]:px-3 [&>td]:py-1.5 [&>td:not(:first-child)]:text-right">
                  <td>{formatDays(point.from, point.to)}</td>
                  <td>{formatNumber(point.views)}</td>
                  <td className="text-faint">{formatNumber(point.previousViews)}</td>
                  <td>{formatNumber(point.visitors)}</td>
                  <td className="text-faint">{formatNumber(point.previousVisitors)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

const Dot = ({ className = "bg-accent" }: { className?: string }) => (
  <span className={cn("absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card", className)} />
);
