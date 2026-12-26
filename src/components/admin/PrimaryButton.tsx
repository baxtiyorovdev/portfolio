import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The one coloured key of a form. Shows a spinner while `pending`. */
export function PrimaryButton({
  children,
  icon,
  className,
  onClick,
  type = "button",
  disabled,
  pending,
}: {
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  pending?: boolean;
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled || pending} className={cn("key solid", className)}>
      {pending ? (
        <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-canvas/30 border-t-canvas" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}
