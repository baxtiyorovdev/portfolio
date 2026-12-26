"use client";

import { useEffect, useRef, useState } from "react";

export type SceneState = "loading" | "ready" | "failed";

/**
 * Mounts a 3D scene after the page is interactive. `create` is called once, with
 * the resolved font for text painted on models; three.js should be imported in it.
 */
export function useScene<S extends { dispose: () => void }>(create: (font: string) => Promise<() => S>) {
  const [state, setState] = useState<SceneState>("loading");
  const scene = useRef<S | null>(null);
  const factory = useRef(create);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const root = document.querySelector(".admin") ?? document.body;
        const barlow = getComputedStyle(root).getPropertyValue("--font-barlow").trim();
        const font = [barlow, "Arial", "sans-serif"].filter(Boolean).join(", ");
        // Labels are painted once, so wait for the typeface, but never hang on it.
        const typeface = document.fonts.load(`700 40px ${font}`).catch(() => {});
        const [mount] = await Promise.all([
          factory.current(font),
          Promise.race([typeface, new Promise((done) => setTimeout(done, 2500))]),
        ]);
        if (cancelled) return;
        scene.current = mount();
        setState("ready");
      } catch (error) {
        console.error("[admin] 3D scene is unavailable:", error);
        if (!cancelled) setState("failed");
      }
    })();
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  return { state, scene };
}
