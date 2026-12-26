"use client";

import { useRef, useState, type ReactNode } from "react";
import { formatCount, formatNumber } from "@/lib/admin-format";
import { cn } from "@/lib/utils";
import { useScene } from "./useScene";

type Country = { code: string | null; label: string; views: number; visitors: number };

/** Headline number beside a globe of visits. The country list and the globe point at each other. */
export function GlobeHero({ countries, total, children }: { countries: Country[]; total: number; children: ReactNode }) {
  const known = countries.filter((country): country is Country & { code: string } => country.code !== null);
  const [active, setActive] = useState<string | null>(known[0]?.code ?? null);
  const [all, setAll] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);

  const { state, scene } = useScene(async () => {
    const { createGlobe } = await import("@/lib/admin3d/globe");
    return () =>
      createGlobe({ canvas: canvas.current!, tag: tag.current!, countries: known, color: "#ff5a4d", onPick: setActive });
  });

  function choose(code: string) {
    setActive(code);
    scene.current?.focus(code);
  }

  const current = known.find((country) => country.code === active);
  const max = Math.max(1, ...countries.map((country) => country.views));
  const listed = all ? countries : countries.slice(0, 6);
  const share = (views: number) => (total > 0 ? Math.round((views / total) * 100) : 0);

  return (
    <div className="relative grid items-center gap-x-6 gap-y-2 lg:grid-cols-[minmax(280px,1fr)_minmax(0,1.15fr)] xl:grid-cols-[380px_minmax(0,1fr)]">
      <div className="relative z-10">
        {children}
        {countries.length > 0 && (
          <>
            <ul aria-label="Countries by page views" className={cn("mt-6 flex flex-col", all && "max-h-[300px] overflow-y-auto")}>
              {listed.map((country) => {
                const on = country.code !== null && country.code === active;
                return (
                  <li key={country.code ?? "unknown"}>
                    <button
                      type="button"
                      disabled={!country.code || state !== "ready"}
                      aria-pressed={country.code ? on : undefined}
                      onClick={() => country.code && choose(country.code)}
                      onPointerEnter={(event) => event.pointerType === "mouse" && country.code && choose(country.code)}
                      className={cn(
                        "relative flex w-full items-baseline gap-3 rounded-[5px] px-2.5 py-1.5 text-left enabled:cursor-pointer",
                        on ? "text-fg" : "text-muted",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn("absolute inset-y-[2px] left-0 rounded-r-[4px]", on ? "bg-accent/45" : "bg-accent/15")}
                        style={{ width: `${(country.views / max) * 100}%` }}
                      />
                      <span className="relative min-w-0 truncate">{country.label}</span>
                      <span className="relative ml-auto font-semibold tabular-nums">{formatNumber(country.views)}</span>
                      <span className="relative w-9 text-right text-[14px] tabular-nums text-faint">{share(country.views)}%</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {countries.length > 6 && (
              <button type="button" onClick={() => setAll(!all)} className="mt-1 cursor-pointer px-2.5 py-2 text-[15px] text-muted underline underline-offset-4 hover:text-fg">
                {all ? "Show fewer" : `Show all ${countries.length} countries`}
              </button>
            )}
          </>
        )}
      </div>

      <div className={cn("scene h-[340px] sm:h-[460px] lg:h-[540px]", state === "failed" && "hidden")} data-state={state}>
        <div aria-hidden className="halftone absolute inset-0 opacity-25 [mask-image:radial-gradient(closest-side,transparent_45%,#000_70%,transparent)]" />
        <canvas
          ref={canvas}
          role="img"
          aria-label={known.length ? `Globe with visits from ${known.length} countries; the list has the same numbers` : "Globe without visits yet"}
        />
        <div ref={tag} className="pin" style={{ opacity: 0 }}>
          {current && (
            <div className="absolute bottom-3 left-0 w-max rounded-md border border-accent bg-canvas/90 px-3 py-1.5">
              <p className="font-semibold leading-tight">{current.label}</p>
              <p className="text-[14px] text-muted">
                {formatCount(current.views, "view")}, {formatCount(current.visitors, "visitor")}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
