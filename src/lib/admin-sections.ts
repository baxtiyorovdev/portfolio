import { COLORS } from "@/lib/laptop/config";

/** Sections of the admin panel. Colours match the part of the public site they edit. */
export const ADMIN_SECTIONS = {
  analytics: { href: "/admin", label: "Analytics", color: COLORS.home },
  profile: { href: "/admin/profile", label: "Profile", color: COLORS.about },
  projects: { href: "/admin/projects", label: "Projects", color: "#ffc12e" },
  resume: { href: "/admin/resume", label: "Resume", color: COLORS.skills },
  home: { href: "/admin/home", label: "Home page", color: COLORS.process },
} as const;
export type AdminSection = keyof typeof ADMIN_SECTIONS;
