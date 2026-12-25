"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { LaptopParts, Stop } from "@/lib/laptop/config";

type LaptopStageProps = {
  stops: Stop[];
  parts: LaptopParts;
  /** The page's sections: one element with `data-stop` per stop, in the same order. */
  children: ReactNode;
};

/** Which laptop part leads to which stop on the exploded first screen. */
const LEADERS = [
  ["projects", "project"],
  ["skills", "skills"],
  ["process", "process"],
  ["education", "education"],
] as const;

/**
 * Keeps the 3D laptop pinned while its sections scroll past. All text is
 * server-rendered; three.js loads afterwards and only adds the picture.
 */
export function LaptopStage({ stops, parts, children }: LaptopStageProps) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const data = useRef({ stops, parts });

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;

    (async () => {
      try {
        const barlow = getComputedStyle(root.current!).getPropertyValue("--font-barlow").trim();
        const font = [barlow, "Arial", "sans-serif"].filter(Boolean).join(", ");
        // The labels are painted once, so wait for the typeface, but never fail or hang on it:
        // next/font's fallback face is a local Arial, and load() rejects where that is missing.
        const typeface = document.fonts.load(`700 40px ${font}`).catch(() => {});
        const [{ createLaptop }] = await Promise.all([
          import("@/lib/laptop/scene"),
          Promise.race([typeface, new Promise((done) => setTimeout(done, 2500))]),
        ]);
        if (cancelled) return;
        dispose = createLaptop({
          stage: stage.current!,
          canvas: canvas.current!,
          sections: [...root.current!.querySelectorAll<HTMLElement>("[data-stop]")],
          font,
          ...data.current,
        });
        stage.current!.dataset.state = "ready";
      } catch (error) {
        console.error("[laptop] 3D scene is unavailable:", error);
        // Phones reserve room for the stage; give it back to the text.
        if (!cancelled && stage.current) stage.current.dataset.state = "failed";
      }
    })();

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  const leaders = LEADERS.flatMap(([name, kind]) => {
    const stop = stops.find((item) => item.kind === kind);
    return stop && stops[0].kind === "home" ? [{ name, stop }] : [];
  });

  return (
    <div ref={root} className="laptop">
      <div ref={stage} className="stage">
        <canvas ref={canvas} aria-hidden />
        {leaders.length > 0 && (
          <div data-leaders className="leaders">
            <svg aria-hidden>
              {leaders.map(({ name, stop }) => (
                <g key={name} data-wire={name} stroke={stop.color} fill="none">
                  <polyline />
                  <circle r="3.5" fill={stop.color} />
                </g>
              ))}
            </svg>
            {leaders.map(({ name, stop }) => (
              <a key={name} data-tag={name} href={`#${stop.id}`} style={{ color: stop.color }}>
                {name === "projects" ? "Projects" : stop.label}
              </a>
            ))}
          </div>
        )}
        {stops.length > 1 && (
          <nav data-rule className="rule" aria-label="Sections">
            {stops.map((stop) => (
              <a key={stop.id} href={`#${stop.id}`} aria-label={stop.label} style={{ "--accent": stop.color }}>
                <i />
              </a>
            ))}
          </nav>
        )}
      </div>
      <div className="stops">{children}</div>
    </div>
  );
}
