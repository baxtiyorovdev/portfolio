import type { Metadata, Viewport } from "next";
import "./globals.css";
import { adminFont } from "@/lib/fonts";
import { siteConfig } from "@/lib/site";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { getPortfolio } from "@/lib/content";
import { buildSiteGraph } from "@/lib/structured-data";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.title,
    template: `%s — ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: [
    siteConfig.name,
    ...siteConfig.alternateNames,
    `@${siteConfig.handle}`,
    "Front End Developer",
    "Frontend Developer Uzbekistan",
    "React Developer",
    "Next.js Developer",
    "TypeScript",
    "Portfolio",
    "Web Developer",
    "Qashqadaryo",
    "Uzbekistan",
  ],
  authors: [{ name: siteConfig.name, url: siteConfig.url }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: siteConfig.title,
    description: siteConfig.description,
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.title,
    description: siteConfig.description,
    creator: `@${siteConfig.handle}`,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION || undefined,
    other: process.env.NEXT_PUBLIC_BING_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_VERIFICATION }
      : undefined,
  },
  category: "technology",
};

export const viewport: Viewport = {
  themeColor: "#151413",
  colorScheme: "dark",
};

// Safety net: pages regenerate hourly even if an admin save missed revalidation.
export const revalidate = 3600;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const data = await getPortfolio();
  return (
    // The attribute tells Next.js to jump, not glide, when the route changes.
    <html lang="en" className={adminFont} data-scroll-behavior="smooth">
      <body className="antialiased">
        <JsonLd data={buildSiteGraph(data)} />
        <PageViewTracker />
        {children}
      </body>
    </html>
  );
}
