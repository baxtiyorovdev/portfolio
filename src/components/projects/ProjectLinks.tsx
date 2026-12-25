import { SmartLink } from "@/components/site/SmartLink";
import type { Project } from "@/types";

export function ProjectLinks({ project }: { project: Project }) {
  const source = project.private ? undefined : project.github;
  if (!project.link && !source) return <p className="quiet">This project is private: there is no public demo or source.</p>;

  return (
    <div className="actions">
      {project.link && (
        <SmartLink className="btn solid" href={project.link}>
          Open live
        </SmartLink>
      )}
      {source && (
        <SmartLink className="btn" href={source}>
          Source
        </SmartLink>
      )}
    </div>
  );
}
