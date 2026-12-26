"use client";

import { saveAbout } from "@/app/admin/actions";
import { IdCard } from "@/components/IdCard";
import type { About, SocialLinks } from "@/types";
import { EditorLayout, Field, Panel, TextArea, TextInput } from "./fields";
import { ImageInput } from "./ImageInput";
import { SaveBar } from "./SaveBar";
import { TagInput } from "./TagInput";
import { useSectionForm } from "./useSectionForm";

export function ProfileForm({ initial }: { initial: About }) {
  const form = useSectionForm(initial, saveAbout);
  const about = form.value;
  const set = (patch: Partial<About>) => form.setValue({ ...about, ...patch });
  const setSocial = (patch: Partial<SocialLinks>) => set({ social: { ...about.social, ...patch } });

  return (
    <EditorLayout preview={<IdCard about={about} draft />}>
      <Panel title="About you" description="Name, job title and texts on the home page and in the resume.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <TextInput value={about.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Job title">
            <TextInput value={about.title} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <Field label="Short tag" hint="For example: Web Developer">
            <TextInput value={about.tag} onChange={(e) => set({ tag: e.target.value })} />
          </Field>
          <Field label="Time zone" hint="Shown in the resume next to the city">
            <TextInput value={about.timezone} onChange={(e) => set({ timezone: e.target.value })} />
          </Field>
          <Field as="group" label="Roles" className="sm:col-span-2">
            <TagInput value={about.roles} onChange={(roles) => set({ roles })} max={8} />
          </Field>
          <Field label="Description" hint="The first sentence opens the home page" className="sm:col-span-2">
            <TextArea value={about.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>
          <Field label="What you are looking for" className="sm:col-span-2">
            <TextArea value={about.about_job} onChange={(e) => set({ about_job: e.target.value })} rows={3} />
          </Field>
          <Field as="group" label="Languages" className="sm:col-span-2">
            <TagInput value={about.languages} onChange={(languages) => set({ languages })} max={10} />
          </Field>
        </div>
      </Panel>

      <Panel title="Photos" description="Upload a file or enter a path from /public.">
        <div className="grid gap-5 sm:grid-cols-2">
          <ImageInput label="Avatar (transparent PNG)" value={about.avatar} onChange={(avatar) => set({ avatar })} />
          <ImageInput label="Photo for search and social" value={about.image} onChange={(image) => set({ image })} />
        </div>
      </Panel>

      <Panel title="Contacts">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email">
            <TextInput type="email" value={about.social.email} onChange={(e) => setSocial({ email: e.target.value })} />
          </Field>
          <Field label="Phone">
            <TextInput type="tel" value={about.social.phone} onChange={(e) => setSocial({ phone: e.target.value })} />
          </Field>
          <Field label="Location">
            <TextInput value={about.social.location} onChange={(e) => setSocial({ location: e.target.value })} />
          </Field>
          <Field label="Experience" hint="Start with a number, like 2+ Years: the home page shows it">
            <TextInput value={about.social.experience} onChange={(e) => setSocial({ experience: e.target.value })} />
          </Field>
          <Field label="Telegram link">
            <TextInput type="url" value={about.social.telegram} onChange={(e) => setSocial({ telegram: e.target.value })} />
          </Field>
          <Field label="GitHub link">
            <TextInput type="url" value={about.social.github} onChange={(e) => setSocial({ github: e.target.value })} />
          </Field>
          <Field label="Instagram link" className="sm:col-span-2">
            <TextInput type="url" value={about.social.instagram} onChange={(e) => setSocial({ instagram: e.target.value })} />
          </Field>
        </div>
      </Panel>

      <SaveBar dirty={form.dirty} pending={form.pending} status={form.status} onSave={form.save} />
    </EditorLayout>
  );
}
