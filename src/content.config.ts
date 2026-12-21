import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const chapter = z.object({
  id: z.string(),
  name: z.string(),
  label: z.string(),
  points: z.string().default(""),
});

const writing = defineCollection({
  loader: glob({
    pattern: "*.md",
    base: "./src/content/writing",
    // Render with the page's current Markdown plugins. Caching the HTML by
    // article text alone can leave old figure controls paired with new CSS.
    deferRender: true,
  }),
  schema: z.object({
    title: z.string(),
    deck: z.string(),
    kind: z.string(),
    language: z.string(),
    platform: z.string().optional(),
    dateLabel: z.string(),
    year: z.string(),
    order: z.number(),
    event: z.string(),
    result: z.string(),
    contribution: z.string(),
    cover: z.string(),
    coverAlt: z.string(),
    coverCaption: z.string(),
    coverWidth: z.number(),
    coverHeight: z.number(),
    chapters: z.array(chapter).default([]),
  }),
});

export const collections = { writing };
