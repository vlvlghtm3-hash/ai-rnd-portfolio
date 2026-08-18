import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const cases = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/cases" }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    status: z.enum(["운영 중", "회고", "진행 중"]),
    year: z.number(),
    order: z.number(),
    tags: z.array(z.string()),
    context: z.string(),
    domainKnowledge: z.string(),
    bottleneck: z.string(),
    initialHypothesis: z.string(),
    planDiscovery: z.string(),
    superpowersChange: z.string(),
    humanJudgment: z.string(),
    outcome: z.string(),
    limitation: z.string(),
    learning: z.string(),
  }),
});

export const collections = { cases };
