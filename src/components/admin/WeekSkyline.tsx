"use client";

import { useEffect, useRef, useState } from "react";
import { WEEKDAYS, formatCount, formatHour } from "@/lib/admin-format";
import { cn } from "@/lib/utils";
import { useScene } from "./useScene";

type Cell = { day: number; hour: number };
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

/** Page views by weekday and hour: a 3D city, or the same numbers as a flat table. */
export function WeekSkyline({ grid }: { grid: number[][] }) {
  const [flat, setFlat] = useState(false);
  const [failed, setFailed] = useState(false);
  const showFlat = flat || failed;

  return (
    <div className="flex flex-col gap-4">
      {!failed && (
        <div className="flex gap-2" role="group" aria-label="View">
          <button type="button" className="key small" aria-pressed={!flat} onClick={() => setFlat(false)}>
            3D
          </button>
          <button type="button" className="key small" aria-pressed={flat} onClick={() => setFlat(true)}>
            Table
          </button>
        </div>
      )}
      {showFlat ? <FlatWeek grid={grid} /> : <City grid={grid} onFail={() => setFailed(true)} />}
    </div>
  );
}

function City({ grid, onFail }: { grid: number[][]; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState<Cell | null>(null);

  const { state } = useScene(async () => {
    const { createSkyline } = await import("@/lib/admin3d/skyline");
    return () =>
      createSkyline({
        canvas: canvas.current!,
        tooltip: tooltip.current!,
        labels: [...box.current!.querySelectorAll<HTMLElement>("[data-hour], [data-day]")],
        grid,
        color: "#ff5a4d",
        onHover: setCell,
      });
  });
  useEffect(() => {
    if (state === "failed") onFail();
  }, [state, onFail]);

  return (
    <div ref={box} className="scene h-[280px] sm:h-[440px]" data-state={state}>
      <canvas ref={canvas} role="img" aria-label="Page views by weekday and hour. The Table button shows every number." />
      <div aria-hidden className={cn("transition-opacity duration-500", state !== "ready" && "opacity-0")}>
        {HOURS.filter((hour) => hour % 3 === 0).map((hour) => (
          <span key={hour} data-hour={hour} className={cn("pin font-mono text-[13px] text-muted", hour % 6 !== 0 && "max-sm:hidden")}>
            <span className="absolute -translate-x-1/2">{String(hour).padStart(2, "0")}</span>
          </span>
        ))}
        {WEEKDAYS.map((name, day) => (
          <span key={name} data-day={day} className={cn("pin font-mono text-[13px] text-muted", day % 2 === 1 && "max-sm:hidden")}>
            <span className="absolute -translate-y-1/2">{name.slice(0, 3)}</span>
          </span>
        ))}
      </div>
      <div ref={tooltip} className="pin z-10">
        {cell && (
          <div className="absolute bottom-3 left-0 w-max -translate-x-1/2 rounded-md bg-fg px-3 py-1.5 text-canvas">
            <p className="font-bold leading-tight">{formatCount(grid[cell.day][cell.hour], "view")}</p>
            <p className="text-[14px]">
              {WEEKDAYS[cell.day]}, {formatHour(cell.hour)} to {formatHour(cell.hour + 1)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function FlatWeek({ grid }: { grid: number[][] }) {
  const max = Math.max(1, ...grid.flat());
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] table-fixed border-separate border-spacing-[2px] text-center text-[13px] tabular-nums">
        <thead className="font-mono text-faint">
          <tr>
            <th className="w-12" aria-label="Day" />
            {HOURS.map((hour) => (
              <th key={hour} className="font-medium" aria-label={formatHour(hour)}>
                {String(hour).padStart(2, "0")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((hours, day) => (
            <tr key={day}>
              <th scope="row" className="text-left font-mono font-medium text-muted">
                <abbr title={WEEKDAYS[day]} className="no-underline">
                  {WEEKDAYS[day].slice(0, 3)}
                </abbr>
              </th>
              {hours.map((views, hour) => (
                <td
                  key={hour}
                  className="h-9 rounded-[3px]"
                  style={{
                    background: views ? `color-mix(in oklab, #ff5a4d ${18 + (views / max) * 82}%, #25221f)` : "#25221f",
                    color: views / max > 0.45 ? "#151413" : views ? "#f6f3ee" : "#999287",
                  }}
                >
                  {views}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
