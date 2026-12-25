import type { Metadata } from "next";
import { ContactPanel } from "@/components/contact/ContactPanel";
import { LaptopStage } from "@/components/laptop/LaptopStage";
import { JsonLd } from "@/components/seo/JsonLd";
import { getPortfolio } from "@/lib/content";
import { COLORS, type Stop } from "@/lib/laptop/config";
import { contactConfig } from "@/lib/portfolio";
import { breadcrumbSchema, contactPageSchema } from "@/lib/structured-data";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Get in touch with Baxtiyorov Shaxriyor for frontend development work, freelance collaboration and project opportunities.",
  alternates: { canonical: "/contact" },
};

const stops: Stop[] = [{ id: "contact", kind: "contact", label: "Contact", color: COLORS.contact }];
const parts = { skills: [], steps: [], years: [] };

export default async function ContactPage() {
  const { about } = await getPortfolio();
  const place = encodeURIComponent(contactConfig.mapQuery);
  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />
      <JsonLd data={contactPageSchema} />
      <LaptopStage stops={stops} parts={parts}>
        <section data-stop id="contact" className="stop tall" style={{ "--accent": COLORS.contact }}>
          <ContactPanel about={about} heading="h1" />
        </section>
      </LaptopStage>
      {/* City-level map on purpose, no exact address: see contactConfig. */}
      <section className="map" aria-label="Location">
        <iframe
          title={`Map of ${contactConfig.mapQuery}`}
          src={`https://www.google.com/maps?q=${place}&z=${contactConfig.zoom}&output=embed`}
          loading="lazy"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
        />
        <p>
          {contactConfig.label}, {about.timezone}
          <a href={`https://www.google.com/maps/search/?api=1&query=${place}`} target="_blank" rel="noreferrer noopener">
            Open in Maps
          </a>
        </p>
      </section>
    </>
  );
}
