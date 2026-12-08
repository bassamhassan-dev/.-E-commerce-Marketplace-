import { z } from 'zod';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

/** The file travels base64: the client reads it, the server parses it. */
export const previewSchema = z.object({
  body: z.object({
    fileName: z.string().trim().min(1).max(200),
    content: z.string().min(1).max(8_000_000),
  }),
});

const row = z.object({
  rowNumber: z.coerce.number().int().min(2).max(2000),
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().max(120).optional().default(''),
  descriptionAr: z.string().trim().min(2).max(5000),
  descriptionEn: z.string().trim().max(5000).optional().default(''),
  categoryId: objectId,
  price: z.coerce.number().int().min(1).max(100_000_000),
  stock: z.coerce.number().int().min(0).max(1_000_000).optional().default(0),
});

/** Only the rows the seller kept reach this, and each one is a product of theirs. */
export const commitSchema = z.object({
  body: z.object({ rows: z.array(row).min(1).max(200) }),
});
