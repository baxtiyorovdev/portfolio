import Link from "next/link";
import { RiDownload2Line } from "react-icons/ri";
import { AdminPage } from "@/components/admin/AdminHeader";
import {
  ChannelBar,
  DEVICE_LABEL,
  Delta,
  PagesTable,
  RangeTabs,
  RankList,
  RecentVisits,
  StatSlab,
} from "@/components/admin/Dashboard";
import { GlobeHero } from "@/components/admin/GlobeHero";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { TrendChart } from "@/components/admin/TrendChart";
import { WeekSkyline } from "@/components/admin/WeekSkyline";
import { Panel } from "@/components/admin/fields";
import { WEEKDAYS, formatCount, formatDuration, formatFullDay, formatHour, formatNumber } from "@/lib/admin-format";
import { requireAdmin } from "@/lib/admin-session";
import { findRange, getAnalytics } from "@/lib/analytics";
import { getPortfolioForAdmin } from "@/lib/content";
import type { PortfolioData } from "@/types";

const percent = (value: number | null) => (value === null ? "–" : `${Math.round(value)}%`);

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireAdmin();
  const range = findRange((await searchParams).range);
  const [stats, { data }] = await Promise.all([getAnalytics(range), getPortfolioForAdmin()]);

  if (!stats) {
    return (
      <AdminPage section="analytics" description="Who visits the portfolio, from where, and what they open.">
        <Panel title="Connect a database to count visits">
          <p className="max-w-[68ch] text-muted">
            Visits are stored in Postgres. On Vercel, connect Neon to the project (Storage, then Neon) so that DATABASE_URL
            is set, then run <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[14px] text-soft">npm run db:push</code>.
            Vercel adds the visitor’s country and city by itself.
          </p>
        </Panel>
        <ContentPanel data={data} />
      </AdminPage>
    );
  }

  const { totals, previous, allTime, week } = stats;
  const period = range.days === 364 ? "the last 52 weeks" : `the last ${range.days} days`;
  const busiest = findBusiest(week);
  // The 3D scenes are built once per key: rebuild them when the numbers change.
  const sceneKey = `${range.key}-${totals.views}`;

  return (
    <AdminPage
      section="analytics"
      description="Who visits the portfolio, from where, and what they open. Your own visits are not counted."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <RangeTabs active={range} />
          <span className="flex gap-2">
            <a href={`/api/admin/export?range=${range.key}`} download className="key small">
              <RiDownload2Line aria-hidden className="size-4" /> CSV
            </a>
            <RefreshButton />
          </span>
        </div>
      }
    >
      <GlobeHero key={sceneKey} countries={stats.countries} total={totals.views}>
        <p className="text-[18px] text-muted">Page views in {period}</p>
        <p className="mt-1 text-[80px] font-bold leading-[0.95] tracking-[-0.03em] sm:text-[104px]">{formatNumber(totals.views)}</p>
        <p className="mt-3 flex flex-wrap items-center gap-x-2">
          <Delta value={totals.views} previous={previous.views} />
          {previous.views > 0 && <span className="text-faint">against {formatNumber(previous.views)} in the period before</span>}
        </p>
        <p className="mt-1 flex items-center gap-2.5">
          <span aria-hidden className="relative flex size-2.5">
            {stats.live > 0 && <span className="absolute inset-0 animate-ping rounded-full bg-good opacity-70" />}
            <span className={`relative size-2.5 rounded-full ${stats.live > 0 ? "bg-good" : "bg-line-strong"}`} />
          </span>
          {stats.live > 0
            ? `${formatCount(stats.live, "visitor")} in the last 5 minutes`
            : "Nobody in the last 5 minutes"}
        </p>
      </GlobeHero>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3 xl:grid-cols-5">
        <StatSlab label="Visitors" value={formatNumber(totals.visitors)} hint="Each person once a day">
          <Delta value={totals.visitors} previous={previous.visitors} />
        </StatSlab>
        <StatSlab
          label="Pages per visit"
          value={totals.pagesPerVisit === null ? "–" : totals.pagesPerVisit.toFixed(1)}
          hint={`${formatCount(totals.visits, "visit")} in total`}
        >
          <Delta value={totals.pagesPerVisit} previous={previous.pagesPerVisit} />
        </StatSlab>
        <StatSlab
          label="Visit length"
          value={totals.seconds === null ? "–" : formatDuration(totals.seconds)}
          hint="First to last page opened"
        >
          <Delta value={totals.seconds} previous={previous.seconds} />
        </StatSlab>
        <StatSlab label="Left after one page" value={percent(totals.singlePage)} hint="Share of all visits">
          <Delta value={totals.singlePage} previous={previous.singlePage} goodWhenUp={false} points />
        </StatSlab>
        <StatSlab label="Opened Contact" value={percent(totals.contact)} hint="Share of visitors">
          <Delta value={totals.contact} previous={previous.contact} points />
        </StatSlab>
      </div>

      <Panel title={range.bucket === 1 ? "Day by day" : "Week by week"}>
        <TrendChart points={stats.trend} />
      </Panel>

      <Panel
        title="When people visit"
        description={
          busiest
            ? `Mostly on ${WEEKDAYS[busiest.day]}s. The busiest hour of the day starts at ${formatHour(busiest.hour)}, Tashkent time.`
            : "Page views by weekday and hour, Tashkent time."
        }
      >
        <WeekSkyline key={sceneKey} grid={week} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Where visits come from">
          <ChannelBar channels={stats.channels} />
          {stats.referrers.length > 0 && (
            <div>
              <h3 className="mb-3 mt-1 font-semibold text-soft">Sites that link to you</h3>
              <RankList items={stats.referrers} total={totals.visits} />
            </div>
          )}
        </Panel>
        <Panel title="Cities" description="By visitors. Vercel works out the location from the network address.">
          <RankList items={stats.cities} total={totals.visitors} empty="Cities appear with the first visit through Vercel" />
        </Panel>
      </div>

      <Panel title="Pages">
        <PagesTable pages={stats.pages} />
      </Panel>

      <Panel title="Devices" description="By visitors.">
        <div className="grid gap-x-10 gap-y-7 md:grid-cols-3">
          {[
            { title: "Device", items: stats.devices.map((item) => ({ ...item, label: DEVICE_LABEL[item.label] ?? item.label })) },
            { title: "Browser", items: stats.browsers },
            { title: "System", items: stats.systems },
          ].map(({ title, items }) => (
            <div key={title} className="min-w-0">
              <h3 className="mb-3 font-semibold text-soft">{title}</h3>
              <RankList items={items} total={totals.visitors} />
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Latest visits" description="The path each visitor took. Not limited to the selected period.">
        <RecentVisits visits={stats.recent} />
      </Panel>

      <ContentPanel data={data} />

      <p className="text-[15px] text-faint">
        {allTime.first
          ? `${formatCount(allTime.views, "page view")} in total since ${formatFullDay(allTime.first)}.`
          : "The first visit will show up here."}
      </p>
    </AdminPage>
  );
}

/** Day and hour with the most page views, each summed over the other. */
function findBusiest(week: number[][]) {
  const days = week.map((hours) => hours.reduce((a, b) => a + b, 0));
  const hours = week[0].map((_, hour) => week.reduce((sum, day) => sum + day[hour], 0));
  const most = Math.max(...days);
  return most > 0 ? { day: days.indexOf(most), hour: hours.indexOf(Math.max(...hours)) } : null;
}

/** What is on the site right now, and what is missing. */
function ContentPanel({ data }: { data: PortfolioData }) {
  const { projects, resume } = data;
  const counts = [
    { value: projects.length, label: "projects", href: "/admin/projects" },
    { value: resume.skills.length, label: "skills", href: "/admin/resume" },
    { value: resume.education.length + resume.developer_education.length, label: "schools and courses", href: "/admin/resume" },
    { value: data.services.length, label: "services", href: "/admin/home" },
  ];
  const used = new Map<string, { label: string; value: number }>();
  for (const name of projects.flatMap((project) => project.technologies)) {
    const key = name.toLowerCase();
    const known = used.get(key);
    // "Html" and "HTML" are the same thing; keep the spelling with more capitals.
    used.set(key, { label: known && known.label < name ? known.label : name, value: (known?.value ?? 0) + 1 });
  }
  const technologies = [...used.values()].sort((a, b) => b.value - a.value).slice(0, 6);
  const open = projects.filter((project) => !project.private);
  const gaps = [
    { names: open.filter((project) => !project.link), text: "no demo link" },
    { names: open.filter((project) => !project.github), text: "no GitHub link" },
    { names: projects.filter((project) => !project.details), text: "no details" },
    { names: projects.filter((project) => !project.gallery?.length), text: "no gallery" },
  ].filter((gap) => gap.names.length > 0);

  return (
    <Panel title="What is on the site">
      <div className="grid gap-x-10 gap-y-7 md:grid-cols-2">
        <div>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-4">
            {counts.map(({ value, label, href }) => (
              <li key={label}>
                <Link href={href} className="group block">
                  <strong className="block text-[34px] font-bold leading-none tracking-[-0.02em]">{value}</strong>
                  <span className="text-muted underline-offset-4 group-hover:text-fg group-hover:underline">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mt-5 flex flex-col gap-1 border-t border-line pt-4 text-muted">
            {gaps.map(({ names, text }) => (
              <li key={text}>
                <span className="text-warn">{text[0].toUpperCase() + text.slice(1)}:</span> {names.map((project) => project.title).join(", ")}
              </li>
            ))}
            {gaps.length === 0 && <li>Every project has its links, details and gallery.</li>}
          </ul>
        </div>
        <div className="min-w-0">
          <h3 className="mb-3 font-semibold text-soft">Technologies by number of projects</h3>
          <RankList items={technologies} total={projects.length} />
        </div>
      </div>
    </Panel>
  );
}
