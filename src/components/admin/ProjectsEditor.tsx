"use client";

import { useState } from "react";
import Image from "next/image";
import { RiArrowDownSLine, RiDeleteBin6Line, RiLockFill } from "react-icons/ri";
import { saveProjects } from "@/app/admin/actions";
import { HOME_PROJECTS, projectColor, type LaptopParts, type Stop } from "@/lib/laptop/config";
import { getProjectCategory } from "@/lib/portfolio";
import type { Project } from "@/types";
import { cn } from "@/lib/utils";
import { AddButton, EditorLayout, Field, MoveButtons, Panel, RemoveButton, TextArea, TextInput, moveItem, replaceItem } from "./fields";
import { ImageInput } from "./ImageInput";
import { LaptopPreview } from "./LaptopPreview";
import { SaveBar } from "./SaveBar";
import { TagInput } from "./TagInput";
import { useSectionForm } from "./useSectionForm";

function newProject(projects: Project[]): Project {
  const id = Math.max(0, ...projects.map((project) => project.id)) + 1;
  return { id, title: "New project", description: "", image: "", gallery: [], technologies: [] };
}

/** Two-step delete: first click arms the button, second click confirms. */
function DeleteButton({ onConfirm, label }: { onConfirm: () => void; label: string }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
      aria-label={armed ? `Confirm deleting ${label}` : `Delete ${label}`}
      data-armed={armed || undefined}
      className={cn("key small danger", !armed && "square")}
    >
      <RiDeleteBin6Line aria-hidden className="size-4" />
      {armed && "Delete?"}
    </button>
  );
}

function ProjectFields({
  project,
  onChange,
  techSuggestions,
}: {
  project: Project;
  onChange: (patch: Partial<Project>) => void;
  techSuggestions: string[];
}) {
  const gallery = project.gallery ?? [];

  return (
    <div className="grid gap-4 border-t border-line p-4 sm:grid-cols-2">
      <Field label="Title">
        <TextInput value={project.title} onChange={(e) => onChange({ title: e.target.value })} />
      </Field>
      <Field label="Demo link (optional)">
        <TextInput
          type="url"
          value={project.link ?? ""}
          onChange={(e) => onChange({ link: e.target.value })}
          placeholder="https://"
        />
      </Field>
      <Field label="Summary" className="sm:col-span-2">
        <TextArea value={project.description} onChange={(e) => onChange({ description: e.target.value })} rows={2} />
      </Field>
      <Field label="Details" hint="Shown when a visitor opens the project" className="sm:col-span-2">
        <TextArea value={project.details ?? ""} onChange={(e) => onChange({ details: e.target.value })} rows={3} />
      </Field>
      <Field label="GitHub link (optional)">
        <TextInput
          type="url"
          value={project.github ?? ""}
          onChange={(e) => onChange({ github: e.target.value })}
          placeholder="https://github.com/"
        />
      </Field>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end">
        <input
          type="checkbox"
          checked={Boolean(project.private)}
          onChange={(e) => onChange({ private: e.target.checked })}
          className="size-5 accent-accent"
        />
        Private project, no code or demo
      </label>
      <Field as="group" label="Technologies" className="sm:col-span-2">
        <TagInput
          value={project.technologies}
          onChange={(technologies) => onChange({ technologies })}
          suggestions={techSuggestions}
          max={15}
        />
      </Field>
      <div className="sm:col-span-2">
        <ImageInput label="Cover, shown on the laptop" value={project.image} onChange={(image) => onChange({ image })} />
      </div>

      <div role="group" aria-label="Gallery" className="flex flex-col gap-4 sm:col-span-2">
        <span className="text-[15px] font-semibold text-soft">Gallery, up to 12 images</span>
        {gallery.map((src, index) => (
          <div key={index} className="flex flex-wrap items-end gap-2">
            <div className="min-w-[240px] flex-1">
              <ImageInput
                label={`Image ${index + 1}`}
                value={src}
                onChange={(next) => onChange({ gallery: gallery.map((item, i) => (i === index ? next : item)) })}
              />
            </div>
            <MoveButtons
              index={index}
              length={gallery.length}
              label={`image ${index + 1}`}
              onMove={(from, to) => onChange({ gallery: moveItem(gallery, from, to) })}
            />
            <RemoveButton
              label={`image ${index + 1}`}
              onClick={() => onChange({ gallery: gallery.filter((_, i) => i !== index) })}
            />
          </div>
        ))}
        {gallery.length < 12 && (
          <AddButton onClick={() => onChange({ gallery: [...gallery, ""] })}>Add image</AddButton>
        )}
      </div>
    </div>
  );
}

const EMPTY_SCREEN: Stop = { id: "empty", kind: "home", label: "No projects", color: projectColor(0) };

export function ProjectsEditor({
  initial,
  techSuggestions,
  parts,
}: {
  initial: Project[];
  techSuggestions: string[];
  parts: LaptopParts;
}) {
  const form = useSectionForm(initial, saveProjects);
  const projects = form.value;
  const [openId, setOpenId] = useState<number | null>(null);
  const [shownId, setShownId] = useState<number | null>(projects[0]?.id ?? null);

  const shown = Math.max(0, projects.findIndex((project) => project.id === shownId));
  const stops = projects.length
    ? projects.map(
        (project, i): Stop => ({
          id: String(project.id),
          kind: "project",
          label: project.title,
          color: projectColor(i),
          // The screen loads the cover through the image optimizer, which needs a complete address.
          screen: { title: project.title, image: project.image || "/logo.jpg" },
        }),
      )
    : [EMPTY_SCREEN];

  function add() {
    const project = newProject(projects);
    form.setValue([...projects, project]);
    setOpenId(project.id);
    setShownId(project.id);
  }

  return (
    <EditorLayout
      preview={
        <LaptopPreview
          stops={stops}
          parts={parts}
          view="project"
          index={shown}
          label={projects.length ? `The laptop shows ${projects[shown].title}` : "The laptop without projects"}
        >
          {projects.length > 0 && (
            <p className="text-center text-[15px] text-muted">
              <strong className="font-semibold text-fg">{projects[shown].title}</strong>
              {shown < HOME_PROJECTS ? `, number ${shown + 1} on the home page` : ", only on the Projects page"}
            </p>
          )}
        </LaptopPreview>
      }
    >
      <Panel
        title={projects.length === 1 ? "1 project" : `${projects.length} projects`}
        description="The order here is the order on the site. Open a project to edit it."
      >
        <ul className="flex flex-col gap-2.5">
          {projects.map((project, index) => {
            const open = openId === project.id;
            return (
              <li
                key={project.id}
                className={cn("rounded-lg border transition-colors", index === shown ? "border-(--dot)" : "border-line")}
                style={{ "--dot": projectColor(index) }}
              >
                <div className="flex flex-wrap items-center gap-3 p-2.5 sm:flex-nowrap">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenId(open ? null : project.id);
                      setShownId(project.id);
                    }}
                    aria-expanded={open}
                    className="flex min-w-0 flex-1 basis-full cursor-pointer items-center gap-3.5 text-left sm:basis-0"
                  >
                    <span className="relative h-14 w-[92px] shrink-0 overflow-hidden rounded-[5px] border-t-[6px] border-(--dot) bg-surface">
                      {project.image && (
                        <Image src={project.image} alt="" fill unoptimized sizes="92px" className="object-cover object-top" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[18px] font-semibold leading-tight">
                        <span className="truncate">{project.title || "Untitled"}</span>
                        {project.private && <RiLockFill aria-label="Private" className="size-4 shrink-0 text-faint" />}
                      </span>
                      <span className="mt-0.5 block truncate text-[15px] text-faint">
                        {project.technologies.join(", ") || getProjectCategory(project)}
                      </span>
                    </span>
                    <RiArrowDownSLine
                      aria-hidden
                      className={cn("size-6 shrink-0 text-faint transition-transform", open && "rotate-180")}
                    />
                  </button>
                  <MoveButtons
                    index={index}
                    length={projects.length}
                    label={project.title}
                    onMove={(from, to) => form.setValue(moveItem(projects, from, to))}
                  />
                  <DeleteButton
                    label={project.title}
                    onConfirm={() => form.setValue(projects.filter((item) => item.id !== project.id))}
                  />
                </div>
                {open && (
                  <ProjectFields
                    project={project}
                    techSuggestions={techSuggestions}
                    onChange={(patch) => form.setValue(replaceItem(projects, index, patch))}
                  />
                )}
              </li>
            );
          })}
        </ul>
        <AddButton onClick={add}>Add project</AddButton>
      </Panel>

      <SaveBar dirty={form.dirty} pending={form.pending} status={form.status} onSave={form.save} />
    </EditorLayout>
  );
}
