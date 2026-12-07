import { z } from 'zod';

import { LEDGER_ENTRY_TYPE_VALUES } from './ledger.accounts.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

export const setCommissionRateSchema = z.object({
  body: z.object({
    sellerId: objectId,
    rateBps: z.coerce.number().int().min(0).max(10_000, 'Basis points, so 10000 is 100%'),
    effectiveFrom: z.coerce.date().optional(),
    note: z.string().trim().max(300).optional(),
  }),
});

export const commissionRateParamsSchema = z.object({ params: z.object({ sellerId: objectId }) });

export const recordCommissionPaymentSchema = z.object({
  body: z.object({
    sellerId: objectId,
    amount: z.coerce.number().int().min(1).max(1_000_000_000),
    reference: z.string().trim().min(2).max(120),
    paidAt: z.coerce.date().optional(),
    note: z.string().trim().max(300).optional(),
  }),
});

export const recordRemittanceSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    amount: z.coerce.number().int().min(1).max(1_000_000_000).optional(),
    reference: z.string().trim().min(2).max(120),
    remittedAt: z.coerce.date().optional(),
  }),
});

export const reviewRemittanceSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({ note: z.string().trim().max(300).optional() })
    .optional()
    .default({}),
});

export const reverseEntrySchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ reason: z.string().trim().min(3).max(300) }),
});

export const listLedgerSchema = z.object({
  query: z.object({
    sellerId: objectId.optional(),
    type: z.enum(LEDGER_ENTRY_TYPE_VALUES).optional(),
    ...pagination,
  }),
});
