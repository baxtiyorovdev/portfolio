/** Number and date formats of the admin panel. */
const integer = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export const formatNumber = (value: number) => (value >= 100_000 ? compact.format(value) : integer.format(value));

/** 1 → "1 view", 1200 → "1,200 views" */
export const formatCount = (value: number, noun: string) => `${formatNumber(value)} ${noun}${value === 1 ? "" : "s"}`;

/** 95 → "1m 35s" */
export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return total % 60 ? `${minutes}m ${total % 60}s` : `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const full = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** `day` is a calendar day, "2026-04-20". */
const date = (day: string) => new Date(`${day}T12:00:00Z`);
export const formatDay = (day: string) => short.format(date(day));
export const formatFullDay = (day: string) => full.format(date(day));
export const formatDays = (from: string, to: string) =>
  from === to ? long.format(date(from)) : `${short.format(date(from))} to ${short.format(date(to))}`;

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const formatHour = (hour: number) => `${String(hour % 24).padStart(2, "0")}:00`;
