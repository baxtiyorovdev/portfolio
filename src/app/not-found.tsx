import Link from "next/link";
import { SiteHeader } from "@/components/site/SiteHeader";
import { siteFonts } from "@/lib/fonts";
import "./(site)/site.css";

export default function NotFound() {
  return (
    <div className={`site ${siteFonts}`}>
      <SiteHeader />
      <main className="page missing">
        <p aria-hidden>404</p>
        <h1>Page not found</h1>
        <p className="lead">There is nothing at this address. It may have moved.</p>
        <div className="actions">
          <Link className="btn solid" href="/">
            Home
          </Link>
          <Link className="btn" href="/projects">
            Projects
          </Link>
        </div>
      </main>
    </div>
  );
}
