"use client";

import { useEffect, useRef } from "react";
import { RiCheckboxCircleFill, RiErrorWarningFill, RiSave3Fill } from "react-icons/ri";
import { PrimaryButton } from "./PrimaryButton";
import type { SaveStatus } from "./useSectionForm";

const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Sticky footer with save state and the save button. Ctrl/⌘ + S saves too. */
export function SaveBar({
  dirty,
  pending,
  status,
  onSave,
}: {
  dirty: boolean;
  pending: boolean;
  status: SaveStatus;
  onSave: () => void;
}) {
  const shortcut = useRef(() => {});
  useEffect(() => {
    shortcut.current = () => {
      if (dirty && !pending) onSave();
    };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyS" || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      shortcut.current();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="sticky bottom-[88px] z-20 flex items-center justify-between gap-3 rounded-[10px] border border-line bg-tile p-3 pl-4 shadow-[0_18px_40px_-10px_rgb(0_0_0/0.9)] lg:bottom-4">
      <div role="status" aria-live="polite" className="min-w-0 text-[15px]">
        {status.type === "error" ? (
          <div className="flex flex-col gap-1 text-bad">
            <span className="flex items-center gap-2 font-semibold">
              <RiErrorWarningFill aria-hidden className="size-4 shrink-0" /> {status.message}
            </span>
            {status.issues?.map((issue) => (
              <span key={issue} className="pl-6 text-[14px] text-soft">
                {issue}
              </span>
            ))}
          </div>
        ) : dirty ? (
          <span className="text-warn">You have unsaved changes</span>
        ) : status.type === "saved" ? (
          <span className="flex items-center gap-2 text-good">
            <RiCheckboxCircleFill aria-hidden className="size-4" />
            Saved at {timeFormat.format(new Date(status.at))}. The site is updated.
          </span>
        ) : (
          <span className="text-faint">No changes yet</span>
        )}
      </div>
      <PrimaryButton
        onClick={onSave}
        disabled={!dirty}
        pending={pending}
        icon={<RiSave3Fill aria-hidden className="size-4" />}
        className="shrink-0"
      >
        Save
      </PrimaryButton>
    </div>
  );
}
