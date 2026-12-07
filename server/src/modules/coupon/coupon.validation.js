import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Not a valid id');
const code = z
  .string()
  .trim()
  .min(3)
  .max(40)
  .regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, dash and underscore only');
const piasters = z.coerce.number().int().min(0).max(100_000_000);

const rules = (value) => {
  if (value.expiresAt <= value.startsAt) return false;
  if (value.type === 'percentage' && (value.value < 1 || value.value > 100)) return false;
  if (value.type === 'fixed' && value.minOrderTotal < value.value) return false;

  return true;
};

const couponBody = z.object({
  code,
  type: z.enum(['percentage', 'fixed']),
  value: z.coerce.number().int().min(1).max(100_000_000),
  minOrderTotal: piasters.default(0),
  startsAt: z.coerce.date(),
  expiresAt: z.coerce.date(),
  usageLimit: z.coerce.number().int().min(1).max(1_000_000).nullable().default(null),
  perUserLimit: z.coerce.number().int().min(1).max(100).default(1),
  active: z.boolean().default(true),
});

export const createCouponSchema = z.object({
  body: couponBody.refine(rules, {
    message:
      'A percentage is 1 to 100, a fixed discount is not above the minimum order, and the expiry comes after the start',
  }),
});

export const updateCouponSchema = z.object({
  params: z.object({ id: objectId }),
  body: couponBody.partial().refine((value) => Object.keys(value).length > 0, {
    message: 'Send at least one field to change',
  }),
});

export const couponIdSchema = z.object({ params: z.object({ id: objectId }) });

export const setActiveSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ active: z.boolean() }),
});

export const listCouponsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    active: z.enum(['true', 'false']).optional(),
  }),
});

/** What the buyer sends with the cart to see the discount before paying. */
export const quoteCouponSchema = z.object({
  body: z.object({ code: z.string().trim().min(1).max(40) }),
});
