import { z } from 'zod';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

export const addCartItemSchema = z.object({
  body: z.object({
    productId: objectId,
    variantId: objectId,
    quantity: z.coerce.number().int().min(1).max(99).default(1),
  }),
});

export const updateCartItemSchema = z.object({
  params: z.object({ itemId: objectId }),
  body: z.object({ quantity: z.coerce.number().int().min(1).max(99) }),
});

export const cartItemIdSchema = z.object({ params: z.object({ itemId: objectId }) });
