"use client";

import type { CSSProperties, PointerEvent, ReactNode } from "react";

/** Leans its content towards the pointer through --rx and --ry (see .slab and .id-card). */
export function Tilt({
  children,
  className,
  style,
  strength = 9,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Largest angle in degrees. */
  strength?: number;
}) {
  function lean(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { currentTarget: box } = event;
    // offsetWidth ignores the transform, so the angle doesn't feed back into itself.
    const rect = box.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) / (box.offsetWidth / 2);
    const y = (event.clientY - rect.top - rect.height / 2) / (box.offsetHeight / 2);
    box.style.setProperty("--ry", `${(x * strength).toFixed(2)}deg`);
    box.style.setProperty("--rx", `${(-y * strength).toFixed(2)}deg`);
  }
  function rest(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.removeProperty("--ry");
    event.currentTarget.style.removeProperty("--rx");
  }
  return (
    <div className={className} style={style} onPointerMove={lean} onPointerLeave={rest}>
      {children}
    </div>
  );
}
