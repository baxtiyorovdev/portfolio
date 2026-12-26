"use client";

import { saveHome } from "@/app/admin/actions";
import { PROCESS_ICONS, SERVICE_ICONS } from "@/lib/icons";
import { COLORS, type Stop } from "@/lib/laptop/config";
import { getLaptopParts } from "@/lib/portfolio";
import type { ProcessIcon, ProcessStep, Resume, Service, ServiceIcon } from "@/types";
import { AddButton, EditorLayout, Field, MoveButtons, Panel, RemoveButton, Row, SelectInput, TextInput, moveItem, replaceItem } from "./fields";
import { LaptopPreview } from "./LaptopPreview";
import { SaveBar } from "./SaveBar";
import { TagInput } from "./TagInput";
import { useSectionForm } from "./useSectionForm";

type HomeContent = { featuredStack: string[]; services: Service[]; workflow: ProcessStep[] };

const STOPS: Stop[] = [{ id: "process", kind: "process", label: "Process", color: COLORS.process }];

/** Select with a live preview of the chosen icon. */
function IconSelect<K extends string>({
  value,
  options,
  onChange,
}: {
  value: K;
  options: Record<K, { icon: React.ComponentType<{ className?: string }>; label: string }>;
  onChange: (next: K) => void;
}) {
  const Preview = options[value].icon;
  return (
    <span className="flex min-w-[170px] flex-1 items-center gap-2.5">
      <Preview aria-hidden className="size-5 shrink-0 text-accent" />
      <SelectInput aria-label="Icon" value={value} onChange={(e) => onChange(e.target.value as K)}>
        {(Object.keys(options) as K[]).map((key) => (
          <option key={key} value={key}>
            {options[key].label}
          </option>
        ))}
      </SelectInput>
    </span>
  );
}

export function HomeForm({ initial, resume }: { initial: HomeContent; resume: Resume }) {
  const form = useSectionForm(initial, saveHome);
  const home = form.value;
  const set = (patch: Partial<HomeContent>) => form.setValue({ ...home, ...patch });

  return (
    <EditorLayout
      preview={
        <LaptopPreview
          stops={STOPS}
          parts={getLaptopParts({ resume, workflow: home.workflow })}
          view="process"
          label="Work steps as modules on the laptop’s board"
        >
          <p className="text-center text-[15px] text-muted">Every work step is a module on the board. Short names fit best.</p>
        </LaptopPreview>
      }
    >
      <Panel title="How you work" description="Steps of the process, in order.">
        <ul className="flex flex-col gap-2.5">
          {home.workflow.map((step, index) => (
            <Row key={index} className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <TextInput
                  aria-label="Step"
                  placeholder="Step"
                  value={step.title}
                  onChange={(e) => set({ workflow: replaceItem(home.workflow, index, { title: e.target.value }) })}
                  className="min-w-[150px] flex-1"
                />
                <IconSelect<ProcessIcon>
                  value={step.icon}
                  options={PROCESS_ICONS}
                  onChange={(icon) => set({ workflow: replaceItem(home.workflow, index, { icon }) })}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <TextInput
                  aria-label="What happens in this step"
                  placeholder="What happens in this step"
                  value={step.description}
                  onChange={(e) => set({ workflow: replaceItem(home.workflow, index, { description: e.target.value }) })}
                  className="min-w-[200px] flex-1"
                />
                <MoveButtons
                  index={index}
                  length={home.workflow.length}
                  label={step.title}
                  onMove={(from, to) => set({ workflow: moveItem(home.workflow, from, to) })}
                />
                <RemoveButton
                  label={step.title}
                  onClick={() => set({ workflow: home.workflow.filter((_, i) => i !== index) })}
                />
              </div>
            </Row>
          ))}
        </ul>
        {home.workflow.length < 6 && (
          <AddButton onClick={() => set({ workflow: [...home.workflow, { title: "", description: "", icon: "build" }] })}>
            Add step
          </AddButton>
        )}
      </Panel>

      <Panel title="Main stack" description="Up to 4 technologies under the buttons on the first screen.">
        <Field as="group" label="Technologies" hint="Suggestions come from your skills">
          <TagInput
            value={home.featuredStack}
            onChange={(featuredStack) => set({ featuredStack })}
            suggestions={resume.skills.map((skill) => skill.name)}
            max={4}
          />
        </Field>
      </Panel>

      <Panel title="Services" description="Listed under the skills on the home page and in the resume.">
        <ul className="flex flex-col gap-2.5">
          {home.services.map((service, index) => (
            <Row key={index} className="flex flex-wrap items-center gap-2">
              <TextInput
                aria-label="Service"
                placeholder="Service"
                value={service.name}
                onChange={(e) => set({ services: replaceItem(home.services, index, { name: e.target.value }) })}
                className="min-w-[170px] flex-1"
              />
              <IconSelect<ServiceIcon>
                value={service.icon}
                options={SERVICE_ICONS}
                onChange={(icon) => set({ services: replaceItem(home.services, index, { icon }) })}
              />
              <MoveButtons
                index={index}
                length={home.services.length}
                label={service.name}
                onMove={(from, to) => set({ services: moveItem(home.services, from, to) })}
              />
              <RemoveButton
                label={service.name}
                onClick={() => set({ services: home.services.filter((_, i) => i !== index) })}
              />
            </Row>
          ))}
        </ul>
        {home.services.length < 12 && (
          <AddButton onClick={() => set({ services: [...home.services, { name: "", icon: "code" }] })}>Add service</AddButton>
        )}
      </Panel>

      <SaveBar dirty={form.dirty} pending={form.pending} status={form.status} onSave={form.save} />
    </EditorLayout>
  );
}
