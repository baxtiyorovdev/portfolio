"use client";

import { useState } from "react";
import { saveResume } from "@/app/admin/actions";
import { COLORS, MAX_CELLS, MAX_KEYS, type Stop } from "@/lib/laptop/config";
import { getLaptopParts } from "@/lib/portfolio";
import type { Education, ProcessStep, Resume } from "@/types";
import { AddButton, EditorLayout, MoveButtons, Panel, RemoveButton, Row, SelectInput, TextInput, moveItem, replaceItem } from "./fields";
import { LaptopPreview } from "./LaptopPreview";
import { SaveBar } from "./SaveBar";
import { useSectionForm } from "./useSectionForm";

const LEVELS = ["Advanced", "Intermediate", "Practicing"];
const STOPS: Stop[] = [{ id: "skills", kind: "skills", label: "Skills", color: COLORS.skills }];

function EducationList({
  items,
  onChange,
  addLabel,
}: {
  items: Education[];
  onChange: (next: Education[]) => void;
  addLabel: string;
}) {
  const nextId = () => Math.max(0, ...items.map((item) => item.id)) + 1;

  return (
    <>
      <ul className="flex flex-col gap-2.5">
        {items.map((item, index) => (
          <Row key={item.id} className="grid gap-2 sm:grid-cols-2">
            <TextInput
              aria-label="Place"
              placeholder="School or course, city"
              value={item.place}
              onChange={(e) => onChange(replaceItem(items, index, { place: e.target.value }))}
              className="sm:col-span-2"
            />
            <TextInput
              aria-label="Period"
              placeholder="2020-2024"
              value={item.period}
              onChange={(e) => onChange(replaceItem(items, index, { period: e.target.value }))}
            />
            <span className="flex items-center gap-2">
              <TextInput
                aria-label="Degree"
                placeholder="Degree"
                value={item.degree}
                onChange={(e) => onChange(replaceItem(items, index, { degree: e.target.value }))}
              />
              <MoveButtons
                index={index}
                length={items.length}
                label={item.place}
                onMove={(from, to) => onChange(moveItem(items, from, to))}
              />
              <RemoveButton label={item.place} onClick={() => onChange(items.filter((_, i) => i !== index))} />
            </span>
          </Row>
        ))}
      </ul>
      <AddButton onClick={() => onChange([...items, { id: nextId(), place: "", period: "", degree: "" }])}>{addLabel}</AddButton>
    </>
  );
}

export function ResumeForm({ initial, workflow }: { initial: Resume; workflow: ProcessStep[] }) {
  const form = useSectionForm(initial, saveResume);
  const resume = form.value;
  const set = (patch: Partial<Resume>) => form.setValue({ ...resume, ...patch });
  const [view, setView] = useState<"skills" | "education">("skills");

  return (
    <EditorLayout
      preview={
        <LaptopPreview
          stops={STOPS}
          parts={getLaptopParts({ resume, workflow })}
          view={view}
          label={view === "skills" ? "Skills as keys of the laptop" : "Schools and courses as battery cells"}
        >
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button type="button" className="key small" aria-pressed={view === "skills"} onClick={() => setView("skills")}>
              Keyboard
            </button>
            <button type="button" className="key small" aria-pressed={view === "education"} onClick={() => setView("education")}>
              Battery
            </button>
          </div>
          <p className="text-center text-[15px] text-muted">
            {view === "skills"
              ? `The first ${MAX_KEYS} skills become keys on the home page.`
              : `The latest ${MAX_CELLS} schools and courses become battery cells.`}
          </p>
        </LaptopPreview>
      }
    >
      <Panel title="Skills" description="Grouped by level on the site, in this order." onFocus={() => setView("skills")}>
        <ul className="grid gap-2.5 2xl:grid-cols-2">
          {resume.skills.map((skill, index) => (
            <Row key={index} className="flex flex-wrap items-center gap-2">
              <TextInput
                aria-label="Skill"
                placeholder="Skill"
                value={skill.name}
                onChange={(e) => set({ skills: replaceItem(resume.skills, index, { name: e.target.value }) })}
                className="min-w-[110px] flex-1"
              />
              <SelectInput
                aria-label={`Level: ${skill.name}`}
                value={skill.level}
                onChange={(e) => set({ skills: replaceItem(resume.skills, index, { level: e.target.value }) })}
                className="!w-[150px]"
              >
                {[...new Set([...LEVELS, skill.level])].map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </SelectInput>
              <MoveButtons
                index={index}
                length={resume.skills.length}
                label={skill.name}
                onMove={(from, to) => set({ skills: moveItem(resume.skills, from, to) })}
              />
              <RemoveButton
                label={skill.name}
                onClick={() => set({ skills: resume.skills.filter((_, i) => i !== index) })}
              />
            </Row>
          ))}
        </ul>
        <AddButton onClick={() => set({ skills: [...resume.skills, { name: "", level: "Intermediate" }] })}>Add skill</AddButton>
      </Panel>

      <Panel title="Schools" onFocus={() => setView("education")}>
        <EducationList items={resume.education} onChange={(education) => set({ education })} addLabel="Add school" />
      </Panel>

      <Panel title="Courses" description="Shown together with schools, sorted by year." onFocus={() => setView("education")}>
        <EducationList
          items={resume.developer_education}
          onChange={(developer_education) => set({ developer_education })}
          addLabel="Add course"
        />
      </Panel>

      <SaveBar dirty={form.dirty} pending={form.pending} status={form.status} onSave={form.save} />
    </EditorLayout>
  );
}
