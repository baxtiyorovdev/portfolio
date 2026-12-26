"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RiRefreshLine } from "react-icons/ri";
import { cn } from "@/lib/utils";

/** Loads the numbers again without leaving the page. */
export function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="key small square"
      aria-label="Refresh the numbers"
      title="Refresh"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      <RiRefreshLine aria-hidden className={cn("size-4", pending && "animate-spin")} />
    </button>
  );
}
