import type { ReactNode } from "react";
import Link from "next/link";
import { RiArrowDownLine, RiArrowRightLine, RiArrowUpLine } from "react-icons/ri";
import { formatCount, formatDuration, formatNumber } from "@/lib/admin-format";
import { ANALYTICS_TIME_ZONE, RANGES, type Channel, type PageRow, type Range, type Ranked, type Visit } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { Tilt } from "@/components/Tilt";

/** Date range presets: the one filter that scopes everything below it. */
export function RangeTabs({ active }: { active: Range }) {
  return (
    <nav aria-label="Period" className="flex gap-2">
      {RANGES.map(({ key, label }) => (
        <Link key={key} href={`/admin?range=${key}`} scroll={false} aria-current={key === active.key ? "page" : undefined} className="key small">
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Change against the period before. `goodWhenUp={false}` flips the colours. */
export function Delta({
  value,
  previous,
  goodWhenUp = true,
  points = false,
}: {
  value: number | null;
  previous: number | null;
  goodWhenUp?: boolean;
  /** Compare percentages by their difference instead of relatively. */
  points?: boolean;
}) {
  if (value === null || previous === null || (!points && previous === 0)) {
    return <span className="text-faint">No earlier data</span>;
  }
  const change = points ? Math.round(value - previous) : Math.round(((value - previous) / previous) * 100);
  if (change === 0) return <span className="text-faint">No change</span>;
  const up = change > 0;
  const Icon = up ? RiArrowUpLine : RiArrowDownLine;
  return (
    <span className={cn("inline-flex items-center gap-1 font-semibold", up === goodWhenUp ? "text-good" : "text-bad")}>
      <Icon aria-hidden className="size-4" />
      <span className="sr-only">{up ? "Up" : "Down"}</span>
      {formatNumber(Math.abs(change))}
      {points ? " points" : "%"}
    </span>
  );
}

/** Number tile: label, value, change, and what exactly is counted. */
export function StatSlab({ label, value, hint, children }: { label: string; value: string; hint: string; children: ReactNode }) {
  return (
    <Tilt className="slab flex min-w-0 flex-col p-4 sm:p-5">
      <p className="font-semibold leading-tight text-soft">{label}</p>
      <p className="mt-2 text-[34px] font-bold leading-none tracking-[-0.02em] sm:text-[40px]" style={{ "--z": "42px" }}>
        {value}
      </p>
      <p className="mt-3 text-[15px]" style={{ "--z": "28px" }}>
        {children}
      </p>
      <p className="mt-1 text-[14px] leading-snug text-faint">{hint}</p>
    </Tilt>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="text-faint">{children}</p>;

/** Ranked list with proportional bars. One hue: the bars encode magnitude only. */
export function RankList({ items, total, empty = "No data yet" }: { items: Ranked[]; total: number; empty?: string }) {
  if (items.length === 0) return <Empty>{empty}</Empty>;
  const max = Math.max(...items.map((item) => item.value));

  return (
    <ol className="flex flex-col gap-3">
      {items.map((item, index) => (
        <li key={`${item.label}-${item.detail}-${index}`}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate">
              {item.label}
              {item.detail && item.detail !== item.label && <span className="ml-2 text-[14px] text-faint">{item.detail}</span>}
            </span>
            <span className="shrink-0 tabular-nums">
              <strong className="font-semibold">{formatNumber(item.value)}</strong>
              {total > 0 && (
                <span className="ml-2 inline-block w-9 text-right text-[14px] text-faint">
                  {Math.round((item.value / total) * 100)}%
                </span>
              )}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-r-[3px] bg-tile">
            <div className="h-full rounded-r-[3px] bg-accent" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

// Checked with the colour-blindness validator against the panel's background.
const CHANNELS: { key: Channel; label: string; color: string }[] = [
  { key: "direct", label: "Direct", color: "#f0574a" },
  { key: "search", label: "Search", color: "#3f8ff0" },
  { key: "social", label: "Social", color: "#c98a06" },
  { key: "other", label: "Other sites", color: "#8f78f0" },
];

/** Shares of all visits as one segmented bar with a legend that carries every number. */
export function ChannelBar({ channels }: { channels: Record<Channel, number> }) {
  const total = CHANNELS.reduce((sum, { key }) => sum + channels[key], 0);
  if (total === 0) return <Empty>No visits yet</Empty>;
  const share = (key: Channel) => Math.round((channels[key] / total) * 100);

  return (
    <div>
      <div aria-hidden className="flex h-7 gap-[2px]">
        {CHANNELS.filter(({ key }) => channels[key] > 0).map(({ key, label, color }) => (
          <div
            key={key}
            title={`${label}: ${formatCount(channels[key], "visit")}, ${share(key)}%`}
            className="min-w-[4px] rounded-[4px] transition-[filter] hover:brightness-125"
            style={{ background: color, flexGrow: channels[key], flexBasis: 0 }}
          />
        ))}
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {CHANNELS.map(({ key, label, color }) => (
          <div key={key} className="flex items-baseline gap-2.5">
            <span aria-hidden className="size-2.5 shrink-0 rounded-[2px]" style={{ background: color }} />
            <dt className="text-muted">{label}</dt>
            <dd className="ml-auto tabular-nums">
              <strong className="font-semibold">{formatNumber(channels[key])}</strong>
              <span className="ml-2 inline-block w-9 text-right text-[14px] text-faint">{share(key)}%</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function PagesTable({ pages }: { pages: PageRow[] }) {
  if (pages.length === 0) return <Empty>No page views yet</Empty>;
  const max = Math.max(...pages.map((page) => page.views));
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[680px] border-collapse text-left">
        <thead className="text-[14px] text-faint">
          <tr className="[&>th]:pb-2.5 [&>th]:font-medium [&>th:not(:first-child)]:pl-6 [&>th:not(:first-child)]:text-right">
            <th>Page</th>
            <th>Views</th>
            <th>Visitors</th>
            <th>Visits start here</th>
            <th>Visits end here</th>
            <th>Time on page</th>
          </tr>
        </thead>
        <tbody>
          {pages.map((page) => (
            <tr
              key={page.path}
              className="border-t border-line tabular-nums [&>td]:py-2.5 [&>td:not(:first-child)]:pl-6 [&>td:not(:first-child)]:text-right"
            >
              <td className="w-[38%]">
                <span className="relative block max-w-[340px] overflow-hidden px-2.5 py-1">
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 rounded-r-[4px] bg-accent/25"
                    style={{ width: `${(page.views / max) * 100}%` }}
                  />
                  <a href={page.path} target="_blank" rel="noreferrer" className="relative block truncate font-mono text-[14px] hover:underline">
                    {page.path}
                  </a>
                </span>
              </td>
              <td className="font-semibold">{formatNumber(page.views)}</td>
              <td className="text-muted">{formatNumber(page.visitors)}</td>
              <td className="text-muted">{formatNumber(page.entries)}</td>
              <td className="text-muted">{formatNumber(page.exits)}</td>
              <td className="text-muted">{page.seconds === null ? "–" : formatDuration(page.seconds)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const visitTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: ANALYTICS_TIME_ZONE,
});

export const DEVICE_LABEL: Record<string, string> = { desktop: "Computer", mobile: "Phone", tablet: "Tablet" };

/** The latest visits, each with the pages in the order they were opened. */
export function RecentVisits({ visits }: { visits: Visit[] }) {
  if (visits.length === 0) return <Empty>No visits yet</Empty>;
  return (
    <ul>
      {visits.map((visit) => {
        const paths = visit.paths.slice(0, 5);
        const more = visit.paths.length - paths.length;
        return (
          <li key={visit.id} className="grid gap-x-6 gap-y-1.5 border-t border-line py-3 first:border-0 first:pt-0 last:pb-0 md:grid-cols-[170px_minmax(0,1fr)_auto]">
            <div>
              <p className="font-semibold leading-snug">{visit.location}</p>
              <time dateTime={visit.at} className="text-[14px] tabular-nums text-faint">
                {visitTime.format(new Date(visit.at))}
              </time>
            </div>
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[14px]">
              {paths.map((path, i) => (
                <li key={i} className="flex items-center gap-2">
                  {i > 0 && <RiArrowRightLine aria-hidden className="size-3.5 text-accent" />}
                  {path}
                </li>
              ))}
              {more > 0 && <li className="text-faint">and {more} more</li>}
            </ol>
            <div className="text-[14px] text-muted md:text-right">
              <p>
                {DEVICE_LABEL[visit.device] ?? visit.device}, {visit.browser} on {visit.os}
              </p>
              <p className="text-faint">
                {visit.referrer ? `from ${visit.referrer}` : "opened directly"}
                {visit.paths.length > 1 && `, stayed ${formatDuration(visit.seconds)}`}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
