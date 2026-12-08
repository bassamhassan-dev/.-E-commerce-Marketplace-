import { z } from 'zod';

import { GOVERNORATE_SLUGS } from '../../shared/geo/governorates.js';
import { inlineAddress, phone } from '../address/address.validation.js';
import { PAYMENT_STATUS_VALUES, SELLER_ORDER_STATUS_VALUES } from './order.states.js';
import { TRACKING_STATUS_VALUES } from './tracking.states.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

export const checkoutSchema = z.object({
  body: z
    .object({
      addressId: objectId.optional(),
      address: inlineAddress.optional(),
      // The number the courier calls. It is its own field, required, and the
      // address phone stays the delivery contact. There is deliberately no email
      // field here: the order takes the email of the signed-in account.
      contactPhone: phone,
      note: z.string().trim().max(500).optional(),
      // Optional: the checkout prices and validates it itself, so a stale code
      // in a saved form is refused by the order, not by the shape of the request.
      couponCode: z.string().trim().min(3).max(40).optional(),
    })
    .refine((data) => Boolean(data.addressId) !== Boolean(data.address), {
      message: 'Send either a saved addressId or a full address, not both',
    }),
});

export const quoteSchema = z.object({
  body: z.object({
    governorate: z.enum(GOVERNORATE_SLUGS, { message: 'Choose a governorate from the list' }),
    // The code the buyer typed is priced with the cart. The checkout charges
    // what the quote showed, so the discount has to be in the quote and not
    // subtracted by the page.
    couponCode: z.string().trim().min(2).max(40).optional(),
  }),
});

export const orderIdSchema = z.object({ params: z.object({ id: objectId }) });

/** The key a checkout was sent with, asked about on its own. */
export const idempotencyKeySchema = z.object({
  params: z.object({ idempotencyKey: z.string().trim().min(8).max(200) }),
});

export const listMineSchema = z.object({ query: z.object(pagination) });

export const cancelOrderSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ reason: z.string().trim().min(3).max(300).optional() }).default({}),
});

export const listSellerOrdersSchema = z.object({
  query: z
    .object({
      status: z.enum(SELLER_ORDER_STATUS_VALUES).optional(),
      paymentStatus: z.enum(PAYMENT_STATUS_VALUES).optional(),
      // Free text over the order number, the buyer's name, and the number the
      // courier calls: the three things a seller has when a customer phones.
      q: z.string().trim().max(80).optional(),
      // A day, not an instant: `to` includes the whole day. Dates are read as
      // UTC, which is how they are stored.
      from: z.coerce.date().optional(),
      to: z.coerce.date().optional(),
      ...pagination,
    })
    .refine((query) => !query.from || !query.to || query.from <= query.to, {
      message: 'The from date must be on or before the to date',
    }),
});

/** One endpoint for every transition: the state machine decides if it is allowed. */
export const transitionSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    to: z.enum(SELLER_ORDER_STATUS_VALUES),
    reason: z.string().trim().max(300).optional(),
    shippingCompany: z.string().trim().max(80).optional(),
    trackingNumber: z.string().trim().max(60).optional(),
    collectedAmount: z.coerce.number().int().min(0).max(100_000_000).optional(),
  }),
});

/**
 * One tracking row. `occurredAt` is what the courier says, which can be earlier
 * than the moment the seller types it in, so it is a date the caller sends.
 */
export const trackingEventSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum(TRACKING_STATUS_VALUES),
    note: z.string().trim().max(300).optional(),
    location: z.string().trim().max(120).optional(),
    occurredAt: z.coerce.date().optional(),
  }),
});

export const adminListOrdersSchema = z.object({
  query: z.object({
    status: z.enum(SELLER_ORDER_STATUS_VALUES).optional(),
    // One shop at a time: the admin's desk asks "what is stuck at this store",
    // and that is the question a status filter alone cannot answer.
    store: objectId.optional(),
    paymentStatus: z
      .enum([
        'not_collected',
        'collected',
        'remitted',
        'reconciled',
        'disputed',
        'reversed',
        'adjustment_required',
      ])
      .optional(),
    ...pagination,
  }),
});
