import { z } from 'zod';

import {
  REFUND_METHOD_VALUES,
  RETURN_REASON_VALUES,
  RETURN_STATUS_VALUES,
} from './return.states.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

export const openReturnSchema = z.object({
  body: z.object({
    sellerOrderId: objectId,
    reason: z.enum(RETURN_REASON_VALUES),
    note: z.string().trim().max(500).optional(),
  }),
});

export const returnIdSchema = z.object({ params: z.object({ id: objectId }) });

export const listReturnsSchema = z.object({
  query: z.object({
    status: z.enum(RETURN_STATUS_VALUES).optional(),
    ...pagination,
  }),
});

export const escalateReturnSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ note: z.string().trim().max(500).optional() }).default({}),
});

/** The seller decides, or an admin decides after an escalation. Same body. */
export const decideReturnSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    decision: z.enum(['approve', 'reject']),
    note: z.string().trim().max(500).optional(),
  }),
});

export const recordRefundSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    amount: z.coerce.number().int().min(1).max(100_000_000),
    method: z.enum(REFUND_METHOD_VALUES),
    reference: z.string().trim().max(120).optional(),
    proofNote: z.string().trim().max(500).optional(),
  }),
});

export const verifyRefundSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    approved: z.boolean(),
    note: z.string().trim().max(500).optional(),
  }),
});
