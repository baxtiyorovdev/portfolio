import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { getPortfolio } from "@/lib/content";
import { siteFonts } from "@/lib/fonts";
import "./site.css";

/** Frame of every public page. The admin panel has its own look (src/app/admin). */
export default async function SiteLayout({ children }: { children: ReactNode }) {
  const { about } = await getPortfolio();
  return (
    <div className={`site ${siteFonts}`}>
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter about={about} />
    </div>
  );
}
