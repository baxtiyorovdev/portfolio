import type { ReactNode } from "react";
import { RiErrorWarningFill, RiInformationFill } from "react-icons/ri";
import { ADMIN_SECTIONS, type AdminSection } from "@/lib/admin-sections";

const updatedFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tashkent",
});

/** Frame of one admin section: sets its colour and shows its title and content source. */
export function AdminPage({
  section,
  description,
  source,
  updatedAt,
  actions,
  children,
}: {
  section: AdminSection;
  description?: string;
  source?: "database" | "defaults" | "no-database";
  updatedAt?: Date | null;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { label, color } = ADMIN_SECTIONS[section];
  return (
    <div className="flex flex-col gap-6" style={{ "--accent": color }}>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h1 className="text-[40px] font-bold leading-none tracking-[-0.015em] sm:text-[48px]">{label}</h1>
          {description && <p className="mt-2.5 max-w-[62ch] text-muted">{description}</p>}
          {source === "database" && updatedAt && (
            <p className="mt-1 text-[15px] text-faint">Last saved {updatedFormat.format(updatedAt)}, Tashkent time</p>
          )}
        </div>
        {actions}
      </header>
      {source === "no-database" && (
        <Notice icon={<RiErrorWarningFill aria-hidden className="mt-0.5 size-5 shrink-0 text-warn" />}>
          The database is not connected, so changes can’t be saved. Set DATABASE_URL (see “Admin panel” in the README).
        </Notice>
      )}
      {source === "defaults" && (
        <Notice icon={<RiInformationFill aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />}>
          The site is showing the content from the code. Your first save copies everything into the database.
        </Notice>
      )}
      {children}
    </div>
  );
}

export function Notice({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-start gap-3 rounded-lg bg-tile px-4 py-3 text-soft">
      {icon}
      <span>{children}</span>
    </p>
  );
}
