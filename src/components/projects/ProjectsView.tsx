"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { TagList } from "@/components/site/Lists";
import { projectColor } from "@/lib/laptop/config";
import { getProjectCategory, getProjectGallery } from "@/lib/portfolio";
import type { Project } from "@/types";
import { ProjectLinks } from "./ProjectLinks";

type Entry = { project: Project; color: string; category: string };

export function ProjectsView({ projects }: { projects: Project[] }) {
  const entries = useMemo<Entry[]>(
    () => projects.map((project, i) => ({ project, color: projectColor(i), category: getProjectCategory(project) })),
    [projects],
  );
  const categories = ["All", ...new Set(entries.map((entry) => entry.category))];
  const [active, setActive] = useState("All");
  const [selected, setSelected] = useState<Entry | null>(null);

  return (
    <>
      <div className="filters" role="group" aria-label="Filter projects">
        {categories.map((category) => (
          <button key={category} type="button" className="btn" aria-pressed={active === category} onClick={() => setActive(category)}>
            {category}
          </button>
        ))}
      </div>

      <ul className="works">
        {entries.map((entry, i) => (
          <li
            key={entry.project.id}
            hidden={active !== "All" && active !== entry.category}
            style={{ "--accent": entry.color }}
          >
            <button type="button" className="work" aria-haspopup="dialog" onClick={() => setSelected(entry)}>
              <Window title={entry.project.title}>
                <Image
                  src={entry.project.image}
                  alt=""
                  fill
                  sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
                  // Not `priority`: its preload would also run on every page that links here.
                  loading={i < 3 ? "eager" : "lazy"}
                />
              </Window>
              <h2>{entry.project.title}</h2>
              <p>{entry.project.description}</p>
              <TagList items={entry.project.technologies} />
            </button>
          </li>
        ))}
      </ul>

      {selected && <ProjectDialog key={selected.project.id} entry={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

/** Screenshot in the same coloured window the laptop shows on the home page. */
function Window({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <span className="window">
      <span className="window-bar" aria-hidden>
        {title}
        <i />
        <i />
        <i />
      </span>
      <span className="window-body">{children}</span>
    </span>
  );
}

function ProjectDialog({ entry: { project, color, category }, onClose }: { entry: Entry; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const gallery = getProjectGallery(project);
  const [image, setImage] = useState(gallery[0]);

  // <dialog> handles focus, Escape and the backdrop; the page behind must not scroll.
  useEffect(() => {
    const element = dialog.current!;
    if (!element.open) element.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="project"
      aria-labelledby="project-title"
      style={{ "--accent": color }}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
    >
      <div className="project-body">
        <div>
          <Window title={project.title}>
            <Image src={image} alt={`${project.title} screenshot`} fill sizes="(max-width: 900px) 100vw, 60vw" />
          </Window>
          {gallery.length > 1 && (
            <div className="thumbs">
              {gallery.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  aria-label={`Screenshot ${i + 1}`}
                  aria-pressed={src === image}
                  onClick={() => setImage(src)}
                >
                  <Image src={src} alt="" fill sizes="96px" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="kicker">{category}</p>
          <h2 id="project-title">{project.title}</h2>
          <p className="details">{project.details || project.description}</p>
          <TagList items={project.technologies} />
          <ProjectLinks project={project} />
        </div>
      </div>
      <button type="button" className="btn close" onClick={() => dialog.current?.close()}>
        Close
      </button>
    </dialog>
  );
}
