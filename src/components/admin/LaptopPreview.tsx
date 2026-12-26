"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { LaptopView } from "@/lib/admin3d/laptop";
import type { LaptopParts, Stop } from "@/lib/laptop/config";
import { cn } from "@/lib/utils";
import { useScene } from "./useScene";

/**
 * The laptop from the public page, showing the content that is being edited.
 * Text changes reach the model after a short pause in typing.
 */
export function LaptopPreview({
  stops,
  parts,
  view,
  index = 0,
  label,
  children,
  className = "h-[300px] sm:h-[380px] xl:h-[460px]",
}: {
  stops: Stop[];
  parts: LaptopParts;
  view: LaptopView;
  index?: number;
  /** What the preview shows, for screen readers. */
  label: string;
  /** Caption or controls under the laptop. */
  children?: ReactNode;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ stops, parts, view, index });
  useEffect(() => {
    latest.current = { stops, parts, view, index };
  });

  const { state, scene } = useScene(async (font) => {
    const { createLaptopPreview } = await import("@/lib/admin3d/laptop");
    return () => createLaptopPreview({ canvas: canvas.current!, font, ...latest.current });
  });

  // Content is compared as text: forms create new arrays on every key press.
  const content = JSON.stringify([stops, parts]);
  useEffect(() => {
    if (state !== "ready") return;
    const timer = setTimeout(() => {
      scene.current?.setStops(latest.current.stops);
      scene.current?.setParts(latest.current.parts);
    }, 450);
    return () => clearTimeout(timer);
  }, [content, state, scene]);

  useEffect(() => {
    if (state === "ready") scene.current?.setView(view, index);
  }, [view, index, state, scene]);

  if (state === "failed") return children ? <div>{children}</div> : null;
  return (
    <div className="flex flex-col gap-3">
      <div className="scene rounded-[10px]" data-state={state}>
        <div aria-hidden className="halftone absolute inset-0 opacity-20 [mask-image:radial-gradient(closest-side,transparent_50%,#000_75%,transparent)]" />
        <div className={cn("relative", className)}>
          <canvas ref={canvas} role="img" aria-label={label} />
        </div>
      </div>
      {children}
    </div>
  );
}
