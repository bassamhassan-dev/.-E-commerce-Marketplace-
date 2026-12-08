import { z } from 'zod';

import { MAX_RATING, MIN_RATING, REVIEW_STATUS_VALUES } from './review.states.js';
import { MAX_REVIEW_COMMENT } from './review.model.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');
const rating = z.coerce
  .number()
  .int()
  .min(MIN_RATING, `A rating is ${MIN_RATING} to ${MAX_RATING} stars`)
  .max(MAX_RATING, `A rating is ${MIN_RATING} to ${MAX_RATING} stars`);
const comment = z.string().trim().max(MAX_REVIEW_COMMENT);

/** The order is the subject of the review: one rating, one comment, one order. */
export const createReviewSchema = z.object({
  body: z.object({
    orderId: objectId,
    rating,
    comment: comment.optional(),
  }),
});

export const updateReviewSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      rating: rating.optional(),
      // null clears the comment and keeps the stars; a missing key leaves it.
      comment: comment.nullable().optional(),
    })
    .refine((data) => data.rating !== undefined || data.comment !== undefined, {
      message: 'Send a new rating, a new comment, or both',
    }),
});

/** The moderation list: every review, narrowed by state or by stars. */
export const listReviewsSchema = z.object({
  query: z.object({
    status: z.enum(REVIEW_STATUS_VALUES).optional(),
    rating: rating.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
});

/** Hiding needs a reason; publishing again is the same call with no reason. */
export const moderateReviewSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum(REVIEW_STATUS_VALUES),
    reason: z.string().trim().max(500).optional(),
  }),
});
