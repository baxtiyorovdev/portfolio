"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { IconType } from "react-icons";
import { RiBarChart2Fill, RiFileList3Line, RiHome5Fill, RiMacbookLine, RiUserSmileFill } from "react-icons/ri";
import { ADMIN_SECTIONS, type AdminSection } from "@/lib/admin-sections";

const ICONS: Record<AdminSection, IconType> = {
  analytics: RiBarChart2Fill,
  profile: RiUserSmileFill,
  projects: RiMacbookLine,
  resume: RiFileList3Line,
  home: RiHome5Fill,
};

/** A column of keys beside the page; on small screens a row of keys at the bottom. */
export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin sections"
      className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-line bg-canvas px-2 pb-[max(6px,env(safe-area-inset-bottom))] pt-1.5 lg:static lg:flex-col lg:justify-start lg:gap-1.5 lg:border-0 lg:bg-transparent lg:p-0"
    >
      {(Object.keys(ADMIN_SECTIONS) as AdminSection[]).map((key) => {
        const { href, label, color } = ADMIN_SECTIONS[key];
        const Icon = ICONS[key];
        const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? "page" : undefined}
            className="nav-link max-lg:flex-col max-lg:gap-1 max-lg:px-1 max-lg:py-0.5 max-lg:text-[12px]"
            style={{ "--accent": color }}
          >
            <span className="key">
              <Icon aria-hidden className="size-[18px]" />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
