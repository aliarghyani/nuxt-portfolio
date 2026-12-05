import { defineCollection, defineContentConfig } from "@nuxt/content";
import { z } from "zod";
import { publicationFields } from "./shared/publishing/model.mjs";
import { readCatalog } from "./scripts/publishing/catalog.mjs";

const exclude = readCatalog()
  .filter((file) => file.data.draft === true)
  .map((file) => file.path);
export default defineContentConfig({
  collections: {
    blog: defineCollection({
      type: "page",
      source: { include: "*/{blog,case-studies}/*.md", exclude },
      schema: z.object({
        ...publicationFields,
        readingMinutes: z.number().optional(),
      }),
    }),
  },
});
