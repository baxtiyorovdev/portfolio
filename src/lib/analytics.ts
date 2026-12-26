import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { getDb, schema, type Database } from "@/db";

/** Days are bucketed in the site owner's time zone (Uzbekistan, GMT+5, no daylight saving). */
export const ANALYTICS_TIME_ZONE = "Asia/Tashkent";
const ZONE_OFFSET = 5 * 3_600_000;
const DAY = 86_400_000;

/** `bucket` is how many days one point of the chart covers. */
export const RANGES = [
  { key: "7", label: "7 days", days: 7, bucket: 1 },
  { key: "30", label: "30 days", days: 30, bucket: 1 },
  { key: "90", label: "90 days", days: 90, bucket: 1 },
  { key: "365", label: "1 year", days: 364, bucket: 7 },
] as const;
export type Range = (typeof RANGES)[number];
export const findRange = (key: string | null | undefined): Range => RANGES.find((range) => range.key === key) ?? RANGES[1];

/** A longer pause than this starts a new visit. */
const VISIT_GAP = sql.raw("interval '30 minutes'");

const pv = schema.pageViews;

// ISO 3166-2 subdivisions of Uzbekistan (Vercel sends the part after "UZ-").
const UZ_REGIONS: Record<string, string> = {
  AN: "Andijan Region",
  BU: "Bukhara Region",
  FA: "Fergana Region",
  JI: "Jizzakh Region",
  NG: "Namangan Region",
  NW: "Navoiy Region",
  QA: "Qashqadaryo Region",
  QR: "Karakalpakstan",
  SA: "Samarqand Region",
  SI: "Sirdaryo Region",
  SU: "Surxondaryo Region",
  TK: "Tashkent City",
  TO: "Tashkent Region",
  XO: "Xorazm Region",
};

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

export function countryName(code: string | null): string {
  if (!code) return "Unknown";
  try {
    return countryNames.of(code) ?? code;
  } catch {
    return code;
  }
}

function regionName(country: string | null, region: string | null): string | null {
  if (!region) return null;
  if (country === "UZ" && UZ_REGIONS[region]) return UZ_REGIONS[region];
  // Other countries only send a code ("CA", "34"); the city says more.
  return null;
}

/* ------------------------------------------------------------- channels --- */

export type Channel = "direct" | "search" | "social" | "other";

const SEARCH = /(^|\.)(google|yandex|ya|bing|duckduckgo|yahoo|baidu|ecosia|brave|startpage)\.[a-z.]+$/;
const SOCIAL =
  /(^|\.)(t\.me|telegram\.(org|me)|instagram\.com|facebook\.com|fb\.com|messenger\.com|linkedin\.com|lnkd\.in|twitter\.com|x\.com|t\.co|threads\.(net|com)|youtube\.com|youtu\.be|reddit\.com|tiktok\.com|vk\.com|ok\.ru|pinterest\.com|discord\.com|whatsapp\.com)$/;

export function channelOf(host: string | null): Channel {
  if (!host) return "direct";
  if (SEARCH.test(host)) return "search";
  return SOCIAL.test(host) ? "social" : "other";
}

/* ------------------------------------------------------------- queries --- */

/** `date` as the calendar day in Tashkent: "2026-04-20". */
const dayKey = (time: number) => new Date(time + ZONE_OFFSET).toISOString().slice(0, 10);

/**
 * The range covers whole days, today included. The period before it is cut off at
 * the same time of day, so a half-finished today isn't compared with a full day.
 */
function periodsOf({ days }: Range, now: number) {
  const midnight = Math.floor((now + ZONE_OFFSET) / DAY) * DAY - ZONE_OFFSET;
  const start = midnight - (days - 1) * DAY;
  return {
    start: new Date(start),
    previousStart: new Date(start - days * DAY),
    previousEnd: new Date(now - days * DAY),
  };
}

const at = (date: Date) => sql`${date.toISOString()}::timestamptz`;

/** Common table expression: page views numbered by visit, and one row per visit. */
function visitsFrom(where: SQL) {
  return sql`
    with seen as (
      select id, created_at, path, referrer, country, region, city, device, browser, os, visitor_id,
        created_at - lag(created_at) over w as since_last,
        lead(created_at) over w - created_at as until_next
      from ${pv} where ${where}
      window w as (partition by visitor_id order by created_at, id)
    ), numbered as (
      select *, count(*) filter (where since_last is null or since_last > ${VISIT_GAP})
        over (partition by visitor_id order by created_at, id) as visit
      from seen
    ), visits as (
      select visitor_id, visit,
        min(created_at) as started,
        max(id) as last_id,
        count(*)::int as pages,
        extract(epoch from max(created_at) - min(created_at))::float as seconds,
        array_agg(path order by created_at, id) as paths,
        (array_agg(referrer order by created_at, id))[1] as referrer,
        (array_agg(country order by created_at, id))[1] as country,
        (array_agg(region order by created_at, id))[1] as region,
        (array_agg(city order by created_at, id))[1] as city,
        min(device) as device, min(browser) as browser, min(os) as os
      from numbered group by visitor_id, visit
    )`;
}

async function rows<T>(db: Database, query: SQL): Promise<T[]> {
  return (await db.execute(query)).rows as T[];
}

export type Ranked = { label: string; detail?: string; value: number };
export type TrendPoint = {
  /** First and last day of the bucket; equal when it is a single day. */
  from: string;
  to: string;
  views: number;
  visitors: number;
  previousViews: number;
  previousVisitors: number;
};
export type PageRow = {
  path: string;
  views: number;
  visitors: number;
  entries: number;
  exits: number;
  /** Average seconds until the next page; null when nobody went on. */
  seconds: number | null;
};
export type Visit = {
  id: number;
  at: string;
  paths: string[];
  seconds: number;
  location: string;
  device: string;
  browser: string;
  os: string;
  referrer: string | null;
};

type VisitTotals = { visits: number; pages: number; single: number; multi: number; seconds: number };

export async function getAnalytics(range: Range) {
  const db = getDb();
  if (!db) return null;

  const now = Date.now();
  const { start, previousStart, previousEnd } = periodsOf(range, now);
  const inRange = sql`created_at >= ${at(start)}`;
  const before = sql`created_at >= ${at(previousStart)} and created_at < ${at(previousEnd)}`;
  const local = sql`(created_at at time zone ${sql.raw(`'${ANALYTICS_TIME_ZONE}'`)})`;

  const [totals, allTime, daily, visitTotals, referrers, pages, ends, hours, countries, cities, tech, recent] =
    await Promise.all([
      rows<Record<"views" | "visitors" | "countries" | "contact" | "views0" | "visitors0" | "contact0" | "live", number>>(
        db,
        sql`select
          count(*) filter (where ${inRange})::int as views,
          count(distinct visitor_id) filter (where ${inRange})::int as visitors,
          count(distinct country) filter (where ${inRange})::int as countries,
          count(distinct visitor_id) filter (where ${inRange} and path = '/contact')::int as contact,
          count(*) filter (where ${before})::int as views0,
          count(distinct visitor_id) filter (where ${before})::int as visitors0,
          count(distinct visitor_id) filter (where ${before} and path = '/contact')::int as contact0,
          count(distinct visitor_id) filter (where created_at > now() - interval '5 minutes')::int as live
        from ${pv} where created_at >= ${at(previousStart)}`,
      ),
      rows<{ views: number; first: string | null }>(
        db,
        sql`select count(*)::int as views, to_char(min(${local}), 'YYYY-MM-DD') as first from ${pv}`,
      ),
      rows<{ day: string; views: number; visitors: number }>(
        db,
        sql`select to_char(${local}, 'YYYY-MM-DD') as day, count(*)::int as views, count(distinct visitor_id)::int as visitors
          from ${pv} where created_at >= ${at(previousStart)} group by 1`,
      ),
      rows<VisitTotals & { current: boolean }>(
        db,
        sql`${visitsFrom(sql`created_at >= ${at(previousStart)}`)}
          select started >= ${at(start)} as current, count(*)::int as visits, sum(pages)::int as pages,
            count(*) filter (where pages = 1)::int as single,
            count(*) filter (where pages > 1)::int as multi,
            coalesce(sum(seconds), 0)::float as seconds
          from visits where started >= ${at(start)} or started < ${at(previousEnd)} group by 1`,
      ),
      rows<{ referrer: string | null; visits: number }>(
        db,
        sql`${visitsFrom(inRange)} select referrer, count(*)::int as visits from visits group by 1 order by 2 desc`,
      ),
      rows<{ path: string; views: number; visitors: number; seconds: number | null }>(
        db,
        sql`${visitsFrom(inRange)}
          select path, count(*)::int as views, count(distinct visitor_id)::int as visitors,
            avg(extract(epoch from until_next)) filter (where until_next <= ${VISIT_GAP})::float as seconds
          from numbered group by 1 order by 2 desc limit 10`,
      ),
      rows<{ path: string; entries: number; exits: number }>(
        db,
        sql`${visitsFrom(inRange)}
          select path, sum(entry)::int as entries, sum(last)::int as exits from (
            select paths[1] as path, 1 as entry, 0 as last from visits
            union all select paths[array_length(paths, 1)], 0, 1 from visits
          ) ends group by 1`,
      ),
      rows<{ day: number; hour: number; views: number }>(
        db,
        sql`select extract(isodow from ${local})::int - 1 as day, extract(hour from ${local})::int as hour, count(*)::int as views
          from ${pv} where ${inRange} group by 1, 2`,
      ),
      rows<{ country: string | null; views: number; visitors: number }>(
        db,
        sql`select country, count(*)::int as views, count(distinct visitor_id)::int as visitors
          from ${pv} where ${inRange} group by 1 order by 2 desc`,
      ),
      rows<{ country: string; region: string | null; city: string | null; visitors: number }>(
        db,
        sql`select country, region, city, count(distinct visitor_id)::int as visitors
          from ${pv} where ${inRange} and country is not null group by 1, 2, 3 order by 4 desc limit 8`,
      ),
      rows<{ device: string | null; browser: string | null; os: string | null; visitors: number }>(
        db,
        sql`select device, browser, os, count(distinct visitor_id)::int as visitors
          from ${pv} where ${inRange} group by grouping sets ((device), (browser), (os)) order by 4 desc`,
      ),
      rows<Omit<Visit, "location"> & { country: string | null; region: string | null; city: string | null }>(
        db,
        // The latest visits of all time; 200 page views are plenty for eight of them.
        sql`${visitsFrom(sql`id in (select id from ${pv} order by created_at desc limit 200)`)}
          select last_id::int as id, to_char(started at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as at,
            paths, seconds, referrer, country, region, city, device, browser, os
          from visits order by started desc limit 8`,
      ),
    ]);

  /* --- chart --- */
  const byDay = new Map(daily.map((row) => [row.day, row]));
  const sum = (from: number, metric: "views" | "visitors") =>
    Array.from({ length: range.bucket }, (_, i) => byDay.get(dayKey(from + i * DAY))?.[metric] ?? 0).reduce((a, b) => a + b, 0);
  const trend: TrendPoint[] = Array.from({ length: range.days / range.bucket }, (_, i) => {
    const from = start.getTime() + i * range.bucket * DAY;
    const earlier = from - range.days * DAY;
    return {
      from: dayKey(from),
      to: dayKey(from + (range.bucket - 1) * DAY),
      views: sum(from, "views"),
      visitors: sum(from, "visitors"),
      previousViews: sum(earlier, "views"),
      previousVisitors: sum(earlier, "visitors"),
    };
  });

  /* --- visits --- */
  const metrics = (row?: VisitTotals) =>
    row && row.visits > 0
      ? {
          visits: row.visits,
          pagesPerVisit: row.pages / row.visits,
          singlePage: (row.single / row.visits) * 100,
          // Page views are all we have, so time on the last page is unknown.
          seconds: row.multi > 0 ? row.seconds / row.multi : null,
        }
      : { visits: 0, pagesPerVisit: null, singlePage: null, seconds: null };
  const total = totals[0];
  const share = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : null);

  /* --- where visits come from --- */
  const channels: Record<Channel, number> = { direct: 0, search: 0, social: 0, other: 0 };
  for (const row of referrers) channels[channelOf(row.referrer)] += row.visits;

  /* --- week --- */
  const week = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  for (const row of hours) week[row.day][row.hour] = row.views;

  const endsOf = new Map(ends.map((row) => [row.path, row]));
  const techList = (key: "device" | "browser" | "os"): Ranked[] =>
    tech.flatMap((row) => (row[key] ? [{ label: row[key], value: row.visitors }] : [])).slice(0, 6);

  return {
    range,
    updatedAt: new Date(now).toISOString(),
    live: total.live,
    allTime: allTime[0],
    totals: {
      views: total.views,
      visitors: total.visitors,
      countries: total.countries,
      contact: share(total.contact, total.visitors),
      ...metrics(visitTotals.find((row) => row.current)),
    },
    previous: {
      views: total.views0,
      visitors: total.visitors0,
      contact: share(total.contact0, total.visitors0),
      ...metrics(visitTotals.find((row) => !row.current)),
    },
    trend,
    week,
    channels,
    referrers: referrers
      .filter((row) => row.referrer)
      .slice(0, 6)
      .map((row): Ranked => ({ label: row.referrer!, value: row.visits })),
    countries: countries.map((row) => ({
      code: row.country,
      label: countryName(row.country),
      views: row.views,
      visitors: row.visitors,
    })),
    cities: cities.map(
      (row): Ranked => ({
        label: row.city ?? regionName(row.country, row.region) ?? countryName(row.country),
        detail: countryName(row.country),
        value: row.visitors,
      }),
    ),
    pages: pages.map(
      (row): PageRow => ({
        ...row,
        entries: endsOf.get(row.path)?.entries ?? 0,
        exits: endsOf.get(row.path)?.exits ?? 0,
      }),
    ),
    devices: techList("device"),
    browsers: techList("browser"),
    systems: techList("os"),
    recent: recent.map(({ country, region, city, ...visit }): Visit => ({
      ...visit,
      location: [city ?? regionName(country, region), countryName(country)].filter(Boolean).join(", "),
    })),
  };
}

export type Analytics = NonNullable<Awaited<ReturnType<typeof getAnalytics>>>;

/** Every page view of the range, oldest first, for the CSV download. */
export async function getPageViews(range: Range) {
  const db = getDb();
  if (!db) return null;
  const { start } = periodsOf(range, Date.now());
  return rows<Record<string, string | null>>(
    db,
    sql`select to_char(created_at at time zone ${sql.raw(`'${ANALYTICS_TIME_ZONE}'`)}, 'YYYY-MM-DD HH24:MI:SS') as time,
        path, referrer, country, region, city, device, browser, os, visitor_id as visitor
      from ${pv} where created_at >= ${at(start)} order by created_at, id`,
  );
}
