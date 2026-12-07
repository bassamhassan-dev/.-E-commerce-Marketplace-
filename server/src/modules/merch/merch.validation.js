import { z } from 'zod';

import { BRAND_WINDOW_LINE_MAX } from './brand-window.model.js';
import { MAX_PRODUCTS_PER_BLOCK } from './deal-block.model.js';
import { isHttpsUrl, PROMO_PLACEMENT_VALUES, PROMO_TONE_VALUES } from './promo.model.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

const localized = (max, { required = true } = {}) =>
  z.object({
    ar: required
      ? z.string().trim().min(2, 'Arabic text must be at least 2 characters').max(max)
      : z.string().trim().max(max).optional(),
    en: z.string().trim().min(2).max(max).optional(),
  });

const key = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes only');

const image = z.object({
  publicId: z.string().trim().max(200).optional(),
  url: z.string().trim().min(1).max(500),
  width: z.coerce.number().int().min(1).max(10000).optional(),
  height: z.coerce.number().int().min(1).max(10000).optional(),
  alt: z.string().trim().max(160).optional(),
});

/** A date the admin sends, or null for "no edge". */
const nullableDate = z.union([z.null(), z.string().trim().datetime({ offset: true }), z.date()]);

/**
 * The one field that becomes an href. Only https gets through, whichever door
 * it arrives by.
 */
const target = z
  .object({
    kind: z.enum(['category', 'search', 'url']),
    slug: z.string().trim().max(60).optional(),
    q: z.string().trim().max(80).optional(),
    href: z.string().trim().max(500).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.kind === 'category' && !value.slug) {
      ctx.addIssue({
        code: 'custom',
        path: ['slug'],
        message: 'Pick the category this card opens',
      });
    }
    if (value.kind === 'search' && !value.q) {
      ctx.addIssue({ code: 'custom', path: ['q'], message: 'Give the search this card runs' });
    }
    if (value.kind === 'url' && !isHttpsUrl(value.href)) {
      ctx.addIssue({
        code: 'custom',
        path: ['href'],
        message: 'A promo link must be an https:// address',
      });
    }
  });

const promoBody = {
  key,
  placement: z.enum(PROMO_PLACEMENT_VALUES),
  order: z.coerce.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
  startsAt: nullableDate.optional(),
  endsAt: nullableDate.optional(),
  tone: z.enum(PROMO_TONE_VALUES),
  image,
  kicker: localized(40),
  title: localized(80),
  sub: localized(140).optional(),
  offer: z
    .object({ label: localized(30), value: localized(30) })
    .nullable()
    .optional(),
  target: target.nullable().optional(),
};

export const createPromoSchema = z.object({ body: z.object(promoBody) });

export const updatePromoSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object(promoBody)
    .partial()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Nothing to update',
    }),
});

export const promoIdSchema = z.object({ params: z.object({ id: objectId }) });

const dealQuery = z.object({
  categorySlug: z.string().trim().max(60).optional(),
  storeSlug: z.string().trim().max(60).optional(),
  minDiscountPercent: z.coerce.number().int().min(0).max(90).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PRODUCTS_PER_BLOCK).optional(),
});

const dealBlockBody = {
  key,
  order: z.coerce.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
  startsAt: nullableDate.optional(),
  endsAt: nullableDate.optional(),
  title: localized(60),
  kind: z.enum(['products', 'categories', 'stores']).optional(),
  source: z.enum(['query', 'curated']),
  categorySlugs: z.array(z.string().trim().min(1).max(60)).max(MAX_PRODUCTS_PER_BLOCK).optional(),
  storeSlugs: z.array(z.string().trim().min(1).max(60)).max(MAX_PRODUCTS_PER_BLOCK).optional(),
  categoryImages: z
    .array(z.object({ slug: z.string().trim().min(1).max(60), url: z.string().trim().min(1) }))
    .max(MAX_PRODUCTS_PER_BLOCK)
    .optional(),
  query: dealQuery.optional(),
  productIds: z.array(objectId).max(MAX_PRODUCTS_PER_BLOCK).optional(),
  promoId: objectId.nullable().optional(),
};

const curatedNeedsProducts = (data) =>
  data.kind === 'categories' ||
  data.kind === 'stores' ||
  data.source !== 'curated' ||
  (Array.isArray(data.productIds) && data.productIds.length > 0);

export const createDealBlockSchema = z.object({
  body: z.object(dealBlockBody).refine(curatedNeedsProducts, {
    path: ['productIds'],
    message: 'A curated block needs at least one product',
  }),
});

export const updateDealBlockSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object(dealBlockBody)
    .partial()
    .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' })
    .refine(curatedNeedsProducts, {
      path: ['productIds'],
      message: 'A curated block needs at least one product',
    }),
});

export const dealBlockIdSchema = z.object({ params: z.object({ id: objectId }) });

/** The list the admin sends is the order; each id has to be one of the rows. */
export const reorderSchema = z.object({
  body: z.object({
    ids: z.array(objectId).min(1, 'Send at least one id').max(200),
  }),
});

/** A switch is its own action, so it cannot be confused with an edit. */
export const toggleActiveSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ isActive: z.boolean() }),
});

export const publicPromoListSchema = z.object({
  query: z.object({ placement: z.enum(PROMO_PLACEMENT_VALUES).optional() }),
});

/**
 * الشباك: a switch and one line. The line is required when it is sent, because
 * an empty window is not a design, it is a bug the admin would never see.
 */
export const saveBrandWindowSchema = z
  .object({
    body: z
      .object({
        isActive: z.boolean().optional(),
        line: z
          .object({
            ar: z.string().trim().min(1, 'اكتب الجملة').max(BRAND_WINDOW_LINE_MAX),
            en: z.string().trim().max(BRAND_WINDOW_LINE_MAX).nullish(),
          })
          .optional(),
      })
      .refine((data) => data.isActive !== undefined || data.line !== undefined, {
        message: 'Nothing to update',
      }),
  });
