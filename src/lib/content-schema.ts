import { z } from "zod";

// Messages are shown to the site owner in the admin panel, after the name of the field.

// Uploaded images come from Vercel Blob; everything else must live in /public.
const BLOB_URL = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i;
const HTTP_URL = /^https?:\/\//;
const URL_MESSAGE = "links must start with http:// or https://";

const text = (max: number) =>
  z.string().trim().min(1, "this field is required").max(max, `use ${max} characters or fewer`);

const imagePath = z
  .string()
  .trim()
  .min(1, "add an image")
  .max(400, "this path is too long")
  .refine((value) => value.startsWith("/") || BLOB_URL.test(value), {
    message: "enter a path from /public or upload an image",
  });

const url = z
  .string()
  .trim()
  .max(300, "this link is too long")
  .refine((value) => HTTP_URL.test(value), { message: URL_MESSAGE });

/** Optional URL: empty form fields become `undefined`. */
const optionalUrl = z
  .string()
  .trim()
  .max(300, "this link is too long")
  .optional()
  .transform((value) => value || undefined)
  .refine((value) => value === undefined || HTTP_URL.test(value), { message: URL_MESSAGE });

const stringList = (max: number, itemMax = 60) =>
  z.array(text(itemMax)).max(max, `${max} items at most`);

export const aboutSchema = z.object({
  name: text(80),
  title: text(80),
  description: text(1000),
  about_job: text(1000),
  image: imagePath,
  avatar: imagePath,
  tag: text(60),
  roles: stringList(8).min(1, "add at least one role"),
  timezone: text(20),
  languages: stringList(10).min(1, "add at least one language"),
  social: z.object({
    email: z.email("enter a valid email address").max(120),
    phone: text(40),
    location: text(80),
    experience: text(40),
    telegram: url,
    github: url,
    instagram: url,
  }),
});

export const projectSchema = z.object({
  id: z.number().int().positive(),
  title: text(80),
  description: text(300),
  details: z
    .string()
    .trim()
    .max(2000, "use 2000 characters or fewer")
    .optional()
    .transform((value) => value || undefined),
  image: imagePath,
  gallery: z.array(imagePath).max(12, "12 images at most").optional(),
  link: optionalUrl,
  github: optionalUrl,
  technologies: stringList(15, 40).min(1, "add at least one technology"),
  private: z.boolean().optional(),
});

export const projectsSchema = z.array(projectSchema).max(50, "50 projects at most");

const educationSchema = z.object({
  id: z.number().int().positive(),
  place: text(120),
  period: text(40),
  degree: text(80),
});

export const resumeSchema = z.object({
  education: z.array(educationSchema).max(20),
  developer_education: z.array(educationSchema).max(20),
  skills: z.array(z.object({ name: text(40), level: text(30) })).max(40, "40 skills at most"),
});

export const SERVICE_ICON_KEYS = ["code", "responsive", "layout", "api", "speed", "motion"] as const;
export const PROCESS_ICON_KEYS = ["discover", "plan", "build", "test", "launch"] as const;

export const homeSchema = z.object({
  featuredStack: stringList(4, 40).min(1, "choose at least one technology"),
  services: z
    .array(z.object({ name: text(40), icon: z.enum(SERVICE_ICON_KEYS) }))
    .min(2, "add at least two services")
    .max(12, "12 services at most"),
  workflow: z
    .array(
      z.object({
        title: text(40),
        description: text(160),
        icon: z.enum(PROCESS_ICON_KEYS),
      }),
    )
    .min(1, "add at least one step")
    .max(6, "6 steps at most"),
});

export const portfolioSchema = z.object({
  about: aboutSchema,
  resume: resumeSchema,
  projects: projectsSchema,
  ...homeSchema.shape,
});
