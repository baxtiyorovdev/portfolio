import type { Metadata } from "next";
import Link from "next/link";
import { IdCard } from "@/components/IdCard";
import { ContactPanel } from "@/components/contact/ContactPanel";
import { LaptopStage } from "@/components/laptop/LaptopStage";
import { ProjectLinks } from "@/components/projects/ProjectLinks";
import { JsonLd } from "@/components/seo/JsonLd";
import { EducationList, SkillLevels, StepList, TagList } from "@/components/site/Lists";
import { getPortfolio } from "@/lib/content";
import { COLORS, HOME_PROJECTS, projectColor, type Stop } from "@/lib/laptop/config";
import { getLaptopParts, getStats } from "@/lib/portfolio";
import { siteConfig } from "@/lib/site";
import { buildProfilePage } from "@/lib/structured-data";

// The home page is the profile: tell social/search crawlers whose it is.
export const metadata: Metadata = {
  title: { absolute: siteConfig.title },
  alternates: { canonical: "/" },
  openGraph: {
    type: "profile",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: siteConfig.title,
    description: siteConfig.description,
    firstName: siteConfig.givenName,
    lastName: siteConfig.familyName,
    username: siteConfig.handle,
  },
};

const firstSentence = (text: string) => text.match(/^.*?[.!?](?=\s|$)/s)?.[0] ?? text;
/** What the first screen leaves out. */
const otherSentences = (text: string) => text.slice(firstSentence(text).length).trim();

export default async function Home() {
  const data = await getPortfolio();
  const { about, resume, services, workflow, featuredStack } = data;
  const stats = getStats(data);
  const projects = data.projects.slice(0, HOME_PROJECTS);

  // One stop per section; the laptop has a pose for each.
  const stops: Stop[] = [
    { id: "home", kind: "home", label: about.name, color: COLORS.home },
    { id: "about", kind: "about", label: "About me", color: COLORS.about },
    ...projects.map((project, i): Stop => ({
      id: i ? `project-${project.id}` : "projects",
      kind: "project",
      label: project.title,
      color: projectColor(i),
      screen: { title: project.title, image: project.image },
    })),
    { id: "skills", kind: "skills", label: "Skills", color: COLORS.skills },
    { id: "process", kind: "process", label: "Process", color: COLORS.process },
    { id: "education", kind: "education", label: "Education", color: COLORS.education },
    { id: "contact", kind: "contact", label: "Contact", color: COLORS.contact },
  ];
  const parts = getLaptopParts(data);

  return (
    <>
      <JsonLd data={buildProfilePage()} />
      <LaptopStage stops={stops} parts={parts}>
        <section data-stop id="home" className="stop hero" style={{ "--accent": COLORS.home }}>
          <div>
            <AnimatedName name={about.name} />
            <p>{firstSentence(about.description)}</p>
            <p className="quiet">{about.social.location}</p>
            <div className="actions">
              <a className="btn solid" href={projects.length ? "#projects" : "#skills"}>
                {projects.length ? "See projects" : "See skills"}
              </a>
              <a className="btn" href={about.social.telegram} target="_blank" rel="noreferrer noopener">
                Telegram
              </a>
            </div>
            <ul className="stats">
              <li>
                <b>{stats.projects}+</b> projects
              </li>
              <li>
                <b>{stats.technologies}+</b> technologies
              </li>
              <li>
                <b>{stats.years}+</b> years coding
              </li>
            </ul>
            <TagList items={featuredStack} />
          </div>
        </section>

        <section data-stop id="about" className="stop about" style={{ "--accent": COLORS.about }}>
          <div>
            <h2>About me</h2>
            {otherSentences(about.description) && <p>{otherSentences(about.description)}</p>}
            <p>{about.about_job}</p>
            <TagList items={about.roles} />
          </div>
          <div>
            <IdCard about={about} />
          </div>
        </section>

        {projects.map((project, i) => (
          <section
            key={project.id}
            data-stop
            id={stops[i + 2].id}
            className="stop"
            style={{ "--accent": projectColor(i) }}
          >
            <div>
              <p className="kicker">
                Project {i + 1} of {data.projects.length}, <Link href="/projects">see all</Link>
              </p>
              <h2>{project.title}</h2>
              <p>{project.description}</p>
              <TagList items={project.technologies} />
              <ProjectLinks project={project} />
            </div>
          </section>
        ))}

        <section data-stop id="skills" className="stop" style={{ "--accent": COLORS.skills }}>
          <div>
            <h2>Skills</h2>
            <SkillLevels resume={resume} />
            <TagList items={services.map((service) => service.name)} />
          </div>
        </section>

        <section data-stop id="process" className="stop" style={{ "--accent": COLORS.process }}>
          <div>
            <h2>How I work</h2>
            <StepList steps={workflow} />
          </div>
        </section>

        <section data-stop id="education" className="stop" style={{ "--accent": COLORS.education }}>
          <div>
            <h2>Education</h2>
            <EducationList resume={resume} />
            <div className="actions">
              <Link className="btn" href="/resume">
                Full resume
              </Link>
            </div>
          </div>
        </section>

        <section data-stop id="contact" className="stop tall" style={{ "--accent": COLORS.contact }}>
          <ContactPanel about={about} />
        </section>
      </LaptopStage>
    </>
  );
}

/** Letters rise one by one (CSS only, so it plays before any script loads). */
function AnimatedName({ name }: { name: string }) {
  let index = 0;
  return (
    <h1>
      <span className="sr-only">{name}</span>
      <span aria-hidden>
        {name.split(/\s+/).map((word, w) => (
          <span key={w}>
            {w > 0 && " "}
            <span className="word">
              {[...word].map((letter, l) => (
                <i key={l} style={{ "--i": index++ }}>
                  {letter}
                </i>
              ))}
            </span>
          </span>
        ))}
      </span>
    </h1>
  );
}
