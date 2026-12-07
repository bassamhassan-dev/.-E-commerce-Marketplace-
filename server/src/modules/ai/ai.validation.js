import { z } from 'zod';

const label = z.string().trim().min(2).max(120);
const attribute = z.object({
  name: z.string().trim().min(1).max(40),
  value: z.string().trim().min(1).max(80),
});

/** What a seller types before the model writes: a name, a category, a few attributes. */
export const describeSchema = z.object({
  body: z.object({
    name: z.object({ ar: label, en: z.string().trim().max(120).optional() }),
    categoryName: z.string().trim().min(2).max(80),
    attributes: z.array(attribute).max(12).default([]),
  }),
});
