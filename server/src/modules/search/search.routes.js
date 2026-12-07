import { Router } from 'express';
import { z } from 'zod';

import { validate } from '../../shared/middleware/validate.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';

const suggestionsSchema = z.object({
  query: z.object({ q: z.string().trim().min(1).max(60) }),
});

/**
 * The search box, in front of the sign-in wall. One read, so the controller
 * lives here with the route rather than in a file of its own.
 */
export function createSearchRouter({ service }) {
  const router = Router();

  router.get(
    '/suggestions',
    validate(suggestionsSchema),
    asyncHandler(async (req, res) =>
      sendSuccess(res, await service.suggestions({ q: req.query.q })),
    ),
  );

  return router;
}
