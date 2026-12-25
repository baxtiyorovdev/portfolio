import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Violet button of the admin panel. */
export function PrimaryButton({
  children,
  className,
  onClick,
  type = "button",
  disabled,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  const classes = cn(
    "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-tile border-[1.5px] border-card bg-primary px-[30px] py-[13px] text-sm font-medium text-white shadow-[0_8px_24px_-8px_rgb(145_108_231/0.6)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-[0_12px_30px_-8px_rgb(145_108_231/0.75)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0",
    className,
  );

  return (
    <button type={type} onClick={onClick} disabled={disabled} className={classes}>
      {children}
    </button>
  );
}
