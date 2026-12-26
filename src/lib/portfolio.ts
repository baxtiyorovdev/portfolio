import type { About, PortfolioData, Project, Resume } from "@/types";
import { MAX_CELLS, MAX_KEYS, type LaptopParts } from "./laptop/config";

/*
 * Pure helpers over PortfolioData. Content itself is loaded on the server with
 * getPortfolio() (src/lib/content.ts) and passed down as props.
 */

/** Human label for a project, derived from its tech + visibility. */
export function getProjectCategory(project: Project): string {
  const tech = project.technologies.map((t) => t.toLowerCase());

  if (project.private) return "Private project";
  if (tech.some((t) => t.includes("next") || t.includes("react")))
    return "Web development";
  if (tech.some((t) => t.includes("prisma") || t.includes("postgresql")))
    return "Full stack project";
  return "Frontend project";
}

/** Always returns a non-empty gallery (falls back to the cover image). */
export function getProjectGallery(project: Project): string[] {
  return project.gallery && project.gallery.length > 0
    ? project.gallery
    : [project.image];
}

/** Skill names grouped by level, keeping the order in which the levels first appear. */
export function getSkillsByLevel(resume: Resume): { level: string; names: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const { name, level } of resume.skills) groups.set(level, [...(groups.get(level) ?? []), name]);
  return [...groups].map(([level, names]) => ({ level, names }));
}

/** Merged, ordered education list (general schooling + developer courses). */
export function getEducationTimeline(resume: Resume) {
  return [
    ...resume.education.map((item) => ({ ...item, kind: "school" as const })),
    ...resume.developer_education.map((item) => ({ ...item, kind: "course" as const })),
  ];
}

/** Education for display, oldest first: "26 School, Qashqadaryo" becomes a title and a place. */
export function getEducationHistory(resume: Resume) {
  const years = (period: string) => {
    const [start = 0, end = Infinity] = (period.match(/\d{4}/g) ?? []).map(Number);
    return { start, end };
  };
  return getEducationTimeline(resume)
    .map(({ id, kind, place, period, degree }) => {
      const comma = place.lastIndexOf(",");
      return {
        key: `${kind}-${id}`,
        title: comma > 0 ? place.slice(0, comma).trim() : place,
        detail: [comma > 0 && place.slice(comma + 1).trim(), degree].filter(Boolean).join(", "),
        period: period.replace(/\s*[-–]\s*/, "–").replace(/present/i, "now"),
        ...years(period),
      };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

/** What the content prints on the 3D laptop: keycaps, board modules and battery cells. */
export function getLaptopParts({ resume, workflow }: Pick<PortfolioData, "resume" | "workflow">): LaptopParts {
  return {
    skills: resume.skills.slice(0, MAX_KEYS).map((skill) => skill.name),
    steps: workflow.map((step) => step.title),
    years: getEducationHistory(resume)
      .slice(-MAX_CELLS)
      .map((item) => (item.start ? `’${String(item.start).slice(-2)}` : "•")),
  };
}

/** Headline numbers, all derived from real data. */
export function getStats(data: PortfolioData) {
  return {
    projects: data.projects.length,
    technologies: data.resume.skills.length,
    years: Number.parseInt(data.about.social.experience, 10) || 1,
  };
}

/**
 * Every distinct technology across skills and projects, in skill order first.
 * Case-insensitive so "Html" and "HTML" collapse into one entry.
 */
export function getAllTechnologies(data: PortfolioData): string[] {
  const seen = new Map<string, string>();
  const names = [
    ...data.resume.skills.map((skill) => skill.name),
    ...data.projects.flatMap((project) => project.technologies),
  ];
  for (const name of names) {
    const key = name.toLowerCase();
    if (!seen.has(key)) seen.set(key, name);
  }
  return [...seen.values()];
}

export const phoneHref = (about: About) => `tel:${about.social.phone.replace(/[^\d+]/g, "")}`;
export const emailHref = (about: About) => `mailto:${about.social.email}`;

/**
 * Contact map, deliberately city-level only (privacy): searching the city name
 * makes Google outline Qarshi as a whole instead of pinning an exact address.
 */
export const contactConfig = {
  label: "Qarshi, Qashqadaryo · Uzbekistan",
  mapQuery: "Qarshi, Qashqadaryo, Uzbekistan",
  zoom: 12,
};
