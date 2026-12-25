import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SmartLink } from "@/components/site/SmartLink";
import { JsonLd } from "@/components/seo/JsonLd";
import { EducationList, SkillLevels, StepList, TagList } from "@/components/site/Lists";
import { getPortfolio } from "@/lib/content";
import { COLORS } from "@/lib/laptop/config";
import { emailHref, phoneHref } from "@/lib/portfolio";
import { getSocialLinks } from "@/lib/social";
import { breadcrumbSchema } from "@/lib/structured-data";

export const metadata: Metadata = {
  title: "Resume",
  description:
    "The resume of Baxtiyorov Shaxriyor — education, developer background, languages and core technical skills.",
  alternates: { canonical: "/resume" },
};

export default async function ResumePage() {
  const data = await getPortfolio();
  const { about, resume } = data;

  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Resume", path: "/resume" },
        ])}
      />
      <div className="page resume">
        <aside>
          <span className="portrait">
            <Image src={about.avatar} alt={about.name} width={240} height={240} priority />
          </span>
          <h1>{about.name}</h1>
          <p className="lead">{about.roles.join(", ")}</p>
          <p>{about.description}</p>
          <p>{about.about_job}</p>
          <div className="actions">
            <Link className="btn solid" href="/contact">
              Hire me
            </Link>
          </div>
          <dl className="facts">
            <div>
              <dt>Location</dt>
              <dd>
                {about.social.location}, {about.timezone}
              </dd>
            </div>
            <div>
              <dt>Experience</dt>
              <dd>{about.social.experience}</dd>
            </div>
            <div>
              <dt>Languages</dt>
              <dd>{about.languages.join(", ")}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>
                <a href={emailHref(about)}>{about.social.email}</a>
              </dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>
                <a href={phoneHref(about)}>{about.social.phone}</a>
              </dd>
            </div>
            <div>
              <dt>Online</dt>
              <dd>
                {getSocialLinks(about)
                  .filter((link) => link.label !== "Email")
                  .map((link) => (
                    <SmartLink key={link.label} href={link.href}>
                      {link.label}
                    </SmartLink>
                  ))}
              </dd>
            </div>
          </dl>
        </aside>
        <div>
          <section style={{ "--accent": COLORS.skills }}>
            <h2>Skills</h2>
            <SkillLevels resume={resume} />
            <TagList items={data.services.map((service) => service.name)} />
          </section>
          <section style={{ "--accent": COLORS.education }}>
            <h2>Education</h2>
            <EducationList resume={resume} />
          </section>
          <section style={{ "--accent": COLORS.process }}>
            <h2>How I work</h2>
            <StepList steps={data.workflow} />
          </section>
        </div>
      </div>
    </>
  );
}
