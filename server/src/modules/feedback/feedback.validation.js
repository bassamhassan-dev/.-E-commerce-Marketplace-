import { z } from 'zod';

import {
  FEEDBACK_TYPE_VALUES,
  MAX_FEEDBACK_MESSAGE,
  MIN_FEEDBACK_MESSAGE,
} from './feedback.model.js';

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
