import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { RiAddLine, RiArrowDownLine, RiArrowUpLine, RiCloseLine } from "react-icons/ri";
import { cn } from "@/lib/utils";

/**
 * Label + control + optional hint. Wraps a single control in a <label>; use
 * as="group" for composite widgets (tag inputs) whose inner buttons must not
 * be activated by clicks on the label text.
 */
export function Field({
  label,
  hint,
  children,
  className,
  as = "label",
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
  as?: "label" | "group";
}) {
  const Tag = as === "label" ? "label" : "div";
  return (
    <Tag className={cn("flex min-w-0 flex-col gap-1.5", className)} {...(as === "group" ? { role: "group", "aria-label": label } : {})}>
      <span className="text-[15px] font-semibold text-soft">{label}</span>
      {children}
      {hint && <span className="text-[14px] text-faint">{hint}</span>}
    </Tag>
  );
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn("input", className)} />;
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={4} {...props} className={cn("input", className)} />;
}

export function SelectInput({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cn("input", className)}>
      {children}
    </select>
  );
}

/** A titled surface that groups related fields or one chart. */
export function Panel({
  title,
  description,
  actions,
  children,
  className,
  onFocus,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Focus anywhere inside; used to turn the 3D preview to what is being edited. */
  onFocus?: () => void;
}) {
  return (
    <section onFocus={onFocus} className={cn("flex min-w-0 flex-col gap-5 rounded-[10px] bg-card p-5 sm:p-6", className)}>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-[22px] font-bold leading-tight tracking-[-0.01em]">{title}</h2>
          {description && <p className="mt-1 max-w-[64ch] text-[15px] text-muted">{description}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

/** One editable row of a list. */
export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <li className={cn("rounded-lg border border-line p-2.5", className)}>{children}</li>;
}

/** Move-up / move-down controls for list rows. */
export function MoveButtons({
  index,
  length,
  onMove,
  label,
}: {
  index: number;
  length: number;
  onMove: (from: number, to: number) => void;
  label: string;
}) {
  return (
    <span className="flex shrink-0 gap-1.5">
      <button
        type="button"
        className="key small square"
        disabled={index === 0}
        onClick={() => onMove(index, index - 1)}
        aria-label={`Move up: ${label}`}
      >
        <RiArrowUpLine aria-hidden className="size-4" />
      </button>
      <button
        type="button"
        className="key small square"
        disabled={index === length - 1}
        onClick={() => onMove(index, index + 1)}
        aria-label={`Move down: ${label}`}
      >
        <RiArrowDownLine aria-hidden className="size-4" />
      </button>
    </span>
  );
}

export function RemoveButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Remove: ${label}`} className="key small square danger">
      <RiCloseLine aria-hidden className="size-4" />
    </button>
  );
}

/** "Add item" button under a list. */
export function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="key self-start">
      <RiAddLine aria-hidden className="size-4" />
      {children}
    </button>
  );
}

/** Form on the left, 3D preview pinned beside it; above it on narrower screens. */
export function EditorLayout({ preview, children }: { preview: ReactNode; children: ReactNode }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,38%)]">
      <aside className="xl:sticky xl:top-6 xl:order-2">{preview}</aside>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </div>
  );
}

/** Immutable array helpers for list editors. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function replaceItem<T>(items: T[], index: number, patch: Partial<T>): T[] {
  return items.map((item, i) => (i === index ? { ...item, ...patch } : item));
}
