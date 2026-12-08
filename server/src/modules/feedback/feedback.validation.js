import { z } from 'zod';

import {
  FEEDBACK_STATUS_VALUES,
  FEEDBACK_TYPE_VALUES,
  MAX_FEEDBACK_MESSAGE,
  MIN_FEEDBACK_MESSAGE,
} from './feedback.model.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');

/**
 * A signed-in sender's address comes from the account, so `email` here is only
 * for a visitor. The service decides which one wins; the schema only makes sure
 * that at least one is present.
 */
export const createFeedbackSchema = z.object({
  body: z.object({
    type: z.enum(FEEDBACK_TYPE_VALUES).default('suggestion'),
    message: z
      .string()
      .trim()
      .min(MIN_FEEDBACK_MESSAGE, `Write at least ${MIN_FEEDBACK_MESSAGE} characters`)
      .max(MAX_FEEDBACK_MESSAGE),
    email: z.string().trim().email().max(160).optional(),
    name: z.string().trim().max(80).optional(),
    page: z.string().trim().max(200).optional(),
  }),
});

/** The desk's list: every message, newest first, narrowed by state or kind. */
export const listFeedbackSchema = z.object({
  query: z.object({
    status: z.enum(FEEDBACK_STATUS_VALUES).optional(),
    type: z.enum(FEEDBACK_TYPE_VALUES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
});

/** Moving a message through its states, with the note kept beside it. */
export const updateFeedbackSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum(FEEDBACK_STATUS_VALUES),
    adminNote: z.string().trim().max(1000).optional(),
  }),
});
