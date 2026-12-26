/*
 * Shared between the server-rendered sections and the three.js scene.
 * Every stop on the page has one colour; together they walk the spectrum.
 */
export const COLORS = {
  home: "#ff5a4d",
  about: "#2fdc9a",
  skills: "#4c9dff",
  process: "#a58bff",
  education: "#ff77c0",
  contact: "#ff5a4d",
} as const;

const PROJECT_COLORS = ["#ff8a3d", "#ffc12e", "#d9e83a", "#7be04f", "#2fdc9a", "#2fd3dc"];
export const projectColor = (index: number) => PROJECT_COLORS[index % PROJECT_COLORS.length];

/** How many projects get their own stop on the home page; the rest live on /projects. */
export const HOME_PROJECTS = PROJECT_COLORS.length;
/** Physical limits of the model: keycaps, board modules and battery cells. */
export const MAX_KEYS = 10;
export const MAX_CELLS = 6;

export type StopKind = "home" | "about" | "project" | "skills" | "process" | "education" | "contact";

export type Stop = {
  /** id of the matching <section>. */
  id: string;
  kind: StopKind;
  label: string;
  color: string;
  /** Projects only: what the laptop screen shows. */
  screen?: { title: string; image: string };
};

/** What is printed on the parts of the laptop. */
export type LaptopParts = { skills: string[]; steps: string[]; years: string[] };

/** Below this width the laptop sits above the text instead of beside it (see site.css). */
export const SMALL_SCREEN = 820;
export const HEADER_HEIGHT = 64;

/** Fired by the contact form after a message is delivered: the screen ripples. */
export const SENT_EVENT = "laptop:sent";
