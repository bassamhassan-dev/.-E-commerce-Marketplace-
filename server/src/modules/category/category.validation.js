import { z } from 'zod';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

const name = z.object({
  ar: z.string().trim().min(2, 'Arabic name must be at least 2 characters').max(80),
  en: z.string().trim().min(2).max(80).optional(),
});

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(40)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes only');

export const createCategorySchema = z.object({
  body: z.object({
    name,
    slug: slug.optional(),
    parentId: objectId.nullable().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  }),
});

export const updateCategorySchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      name: name.optional(),
      slug: slug.optional(),
      parentId: objectId.nullable().optional(),
      isActive: z.boolean().optional(),
      sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' }),
});

export const categoryIdSchema = z.object({ params: z.object({ id: objectId }) });

export const categorySlugSchema = z.object({
  params: z.object({ slug: z.string().trim().min(1).max(60) }),
});
