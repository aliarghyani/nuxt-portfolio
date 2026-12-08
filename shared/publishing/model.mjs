import { z } from "zod";
import { publicationProjects } from "./projects.mjs";

export const topics = [
  "ai-assisted-engineering",
  "frontend-architecture",
  "business-digitization",
  "knowledge-systems",
];
const text = z.string().trim().min(1);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const day = z.iso.date();
const asset = z
  .string()
  .regex(
    /^\/img\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:png|jpe?g|webp|avif)$/i,
  );
const route = z
  .string()
  .regex(/^\/(?:fa\/)?(?:blog|case-studies)\/[a-z0-9]+(?:-[a-z0-9]+)*$/);
const flowStep = z
  .object({
    title: text,
    description: text,
    inputs: z.array(text).min(2).max(4).optional(),
    branches: z
      .array(z.object({ title: text, destination: text }).strict())
      .min(2)
      .max(4)
      .optional(),
  })
  .strict();
export const publicationFields = {
  title: text,
  description: text,
  date: day,
  tags: z.array(text).min(1),
  author: text,
  draft: z.boolean().optional(),
  updatedAt: day.optional(),
  translationId: slug.optional(),
  topic: z.enum(topics).optional(),
  image: asset.optional(),
  imageAlt: text.optional(),
  socialTitle: text.optional(),
  socialDescription: text.optional(),
  socialImage: asset.optional(),
  related: z.array(route).optional(),
  project: z.enum(publicationProjects).optional(),
  disclosure: text.optional(),
  flow: z
    .object({
      title: text,
      steps: z.array(flowStep).min(2).max(12),
    })
    .strict()
    .optional(),
};
export const publicationSchema = z.object(publicationFields).strict();
