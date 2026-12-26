"use client";

import Image from "next/image";
import { useState } from "react";
import { RiLoopLeftLine } from "react-icons/ri";
import type { About } from "@/types";
import { Tilt } from "./Tilt";

/** next/image throws on a half-typed path, so only show what looks complete. */
const previewable = (src: string) => src.startsWith("/") || /^https:\/\/[^/]+\/./.test(src);

/**
 * The profile as a badge: photo and name in front, contacts on the back.
 * On the home page and, as a live preview (`draft`), in the admin panel.
 */
export function IdCard({ about, draft = false }: { about: About; draft?: boolean }) {
  const [turned, setTurned] = useState(false);
  const contacts = [
    ["Email", about.social.email],
    ["Phone", about.social.phone],
    ["Based in", `${about.social.location}, ${about.timezone}`],
    ["Experience", about.social.experience],
    ["Languages", about.languages.join(", ")],
  ];

  return (
    <div className="id-badge relative flex flex-col items-center gap-5 overflow-clip rounded-[10px] px-4 pb-4 text-[16px]">
      <div aria-hidden className="halftone absolute inset-0 opacity-20 [mask-image:linear-gradient(#000,transparent_85%)]" />
      {/* Strap and clip the badge hangs on */}
      <div aria-hidden className="strap relative -mb-9 h-[72px] w-9 border-x-[1.5px] border-accent bg-canvas">
        <span className="absolute -bottom-3 left-1/2 h-5 w-14 -translate-x-1/2 rounded-md border-[1.5px] border-line-strong bg-tile" />
      </div>
      <Tilt strength={14} className="flex w-full justify-center py-3">
        <div className="id-card" style={{ "--turn": turned ? "180deg" : "0deg" }}>
          {[-5, -3, -1, 1, 3].map((z) => (
            <i key={z} aria-hidden style={{ transform: `translateZ(${z}px)` }} />
          ))}
          <div className="side flex flex-col p-5" style={{ transform: "translateZ(5px)" }} aria-hidden={turned}>
            <span aria-hidden className="mx-auto h-2 w-14 rounded-full border border-line-strong bg-canvas" />
            <div className="relative mt-4 min-h-0 flex-1 overflow-hidden rounded-lg bg-accent">
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle,#15141333_1.6px,transparent_1.9px)] [background-size:11px_11px]" />
              {previewable(about.avatar) && (
                <Image src={about.avatar} alt="" fill unoptimized={draft} sizes="260px" className="object-contain object-bottom" />
              )}
            </div>
            <p className="depth mt-4 break-words text-[27px] font-bold leading-[1.05] tracking-[-0.01em]">{about.name || "Name"}</p>
            <p className="depth mt-1.5 break-words font-mono text-[14px] text-accent" style={{ "--z": "14px" }}>
              {about.title || "Job title"}
            </p>
          </div>
          <div className="side flex flex-col p-6" style={{ transform: "rotateY(180deg) translateZ(5px)" }} aria-hidden={!turned}>
            <span aria-hidden className="mx-auto h-2 w-14 rounded-full border border-line-strong bg-canvas" />
            <dl className="mt-6 flex flex-col gap-3.5">
              {contacts.map(([term, value]) => (
                <div key={term}>
                  <dt className="text-[14px] text-faint">{term}</dt>
                  <dd className="break-words font-semibold leading-snug">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Tilt>
      <button type="button" className="key small relative" onClick={() => setTurned(!turned)}>
        <RiLoopLeftLine aria-hidden className="size-4" />
        Turn over
      </button>
    </div>
  );
}
