import type { Metadata } from "next";
import { ProjectsView } from "@/components/projects/ProjectsView";
import { JsonLd } from "@/components/seo/JsonLd";
import { getPortfolio } from "@/lib/content";
import { breadcrumbSchema, buildProjectsCollection } from "@/lib/structured-data";

export const metadata: Metadata = {
  title: "Projects",
  description:
    "Frontend and full-stack projects by Baxtiyorov Shaxriyor — live demos, source code and detailed case previews.",
  alternates: { canonical: "/projects" },
};

export default async function ProjectsPage() {
  const data = await getPortfolio();
  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Projects", path: "/projects" },
        ])}
      />
      <JsonLd data={buildProjectsCollection(data)} />
      <div className="page">
        <h1>Projects</h1>
        <p className="lead">
          Frontend and full-stack work. Open a project for its gallery, stack and links, or see{" "}
          <a href={data.about.social.github} target="_blank" rel="noreferrer noopener">
            more on GitHub
          </a>
          .
        </p>
        <ProjectsView projects={data.projects} />
      </div>
    </>
  );
}
