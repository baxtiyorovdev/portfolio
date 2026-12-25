import { SmartLink } from "@/components/site/SmartLink";
import { siteConfig } from "@/lib/site";
import { getSocialLinks } from "@/lib/social";
import type { About } from "@/types";

export function SiteFooter({ about }: { about: About }) {
  return (
    <footer className="site-footer">
      <span>
        © {new Date().getFullYear()} {about.name}, @{siteConfig.handle}
      </span>
      {getSocialLinks(about).map(({ label, href }) => (
        <SmartLink key={label} href={href}>
          {label}
        </SmartLink>
      ))}
    </footer>
  );
}
