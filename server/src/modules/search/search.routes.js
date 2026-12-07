import { Router } from 'express';
import { z } from 'zod';

import { validate } from '../../shared/middleware/validate.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { searchByImageSchema } from './visual-search.validation.js';

const suggestionsSchema = z.object({
  query: z.object({ q: z.string().trim().min(1).max(60) }),
});

/**
 * The search box, in front of the sign-in wall. One read, so the controller
 * lives here with the route rather than in a file of its own.
 */
export function createSearchRouter({ service, visualSearch, rateLimiters }) {
  const router = Router();

  router.get(
    '/suggestions',
    validate(suggestionsSchema),
    asyncHandler(async (req, res) =>
      sendSuccess(res, await service.suggestions({ q: req.query.q })),
    ),
  );

  // Search by photo costs a provider call every time, so it sits behind an
  // account and the same per-account limiter the writing service uses. A
  // visitor who is not signed in still has the text search, which costs nothing.
  if (visualSearch) {
    router.post(
      '/by-image',
      requireAuth,
      rateLimiters.ai,
      validate(searchByImageSchema),
      asyncHandler(async (req, res) => sendSuccess(res, await visualSearch.byImage(req.body))),
    );
  }

  return router;
}
