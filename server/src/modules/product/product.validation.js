import { z } from 'zod';

import { PRODUCT_STATUS_VALUES } from './product.states.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

const localized = (max) => ({
  ar: z.string().trim().min(2).max(max),
  en: z.string().trim().min(2).max(max).optional(),
});

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

const variant = z.object({
  sku: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9._-]+$/, 'A SKU can use letters, numbers, dot, dash and underscore'),
  attributes: z
    .record(z.string().trim().min(1).max(30), z.string().trim().min(1).max(40))
    .optional(),
  price: z.coerce.number().int().min(1, 'The price must be at least 1 piaster').max(100_000_000),
  compareAtPrice: z.coerce.number().int().min(1).max(100_000_000).optional(),
  stock: z.coerce.number().int().min(0).max(1_000_000).default(0),
  isActive: z.boolean().optional(),
});

export const createProductSchema = z.object({
  body: z.object({
    name: z.object(localized(120)),
    description: z.object(localized(5000)),
    categoryId: objectId,
    variants: z.array(variant).max(30).optional(),
  }),
});

export const updateProductSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      name: z.object(localized(120)).optional(),
      description: z.object(localized(5000)).optional(),
      categoryId: objectId.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' }),
});

export const productIdSchema = z.object({ params: z.object({ id: objectId }) });

export const variantParamsSchema = z.object({
  params: z.object({ id: objectId, variantId: objectId }),
});

export const addVariantSchema = z.object({
  params: z.object({ id: objectId }),
  body: variant,
});

export const updateVariantSchema = z.object({
  params: z.object({ id: objectId, variantId: objectId }),
  body: variant
    .partial()
    .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' }),
});

export const setStockSchema = z.object({
  params: z.object({ id: objectId, variantId: objectId }),
  body: z.object({
    quantity: z.coerce.number().int().min(0).max(1_000_000),
    note: z.string().trim().max(300).optional(),
  }),
});

export const addImageSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    publicId: z.string().trim().min(1).max(200),
    // The storefront loads this for every visitor, so it has to be a photo over
    // https: a javascript:, data: or plain-http URL is refused at the door.
    url: z
      .string()
      .trim()
      .url('The image URL must be a full URL')
      .refine((value) => value.startsWith('https://'), 'The image URL must start with https://'),
    width: z.coerce.number().int().min(1).max(20000).optional(),
    height: z.coerce.number().int().min(1).max(20000).optional(),
    alt: z.string().trim().max(160).optional(),
  }),
});

export const removeImageSchema = z.object({
  params: z.object({ id: objectId }),
  query: z.object({ publicId: z.string().trim().min(1).max(200) }),
});

export const listMineSchema = z.object({
  query: z.object({
    status: z.enum(PRODUCT_STATUS_VALUES).optional(),
    q: z.string().trim().max(80).optional(),
    ...pagination,
  }),
});

export const lowStockSchema = z.object({
  query: z.object({
    threshold: z.coerce.number().int().min(0).max(1_000).default(5),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
});

export const listMovementsSchema = z.object({
  params: z.object({ id: objectId }),
  query: z.object(pagination),
});

export const publicListSchema = z.object({
  query: z.object({
    category: z.string().trim().max(60).optional(),
    store: z.string().trim().max(60).optional(),
    q: z.string().trim().max(80).optional(),
    minPrice: z.coerce.number().int().min(0).max(100_000_000).optional(),
    maxPrice: z.coerce.number().int().min(0).max(100_000_000).optional(),
    sort: z.enum(['newest', 'price_asc', 'price_desc', 'discount', 'best_selling']).optional(),
    // A discount is a percentage read off a variant's own compareAtPrice. Out of
    // range is refused rather than clamped: 300 is a typo, not 90.
    minDiscount: z.coerce.number().int().min(0).max(90).optional(),
    ...pagination,
  }),
});

export const publicProductSchema = z.object({
  params: z.object({ slug: z.string().trim().min(1).max(80) }),
});

export const adminListSchema = z.object({
  query: z.object({
    status: z.enum(PRODUCT_STATUS_VALUES).optional(),
    storeId: objectId.optional(),
    ...pagination,
  }),
});

export const hideProductSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    reason: z.string().trim().min(10, 'Give a reason of at least 10 characters').max(500),
  }),
});
