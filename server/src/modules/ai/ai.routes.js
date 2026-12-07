import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createAiController } from './ai.controller.js';
import { describeSchema } from './ai.validation.js';

/**
 * The writing service, behind the shop's own door: a signed-in seller or admin,
 * a validated body, and the per-account limiter. The provider is never called
 * from the browser and its key never leaves this server.
 */
export function createAiRouter({ service, rateLimiters }) {
  const router = Router();
  const controller = createAiController({ service });

  router.post(
    '/products/description',
    requireAuth,
    requireRole(ROLES.SELLER, ROLES.ADMIN),
    rateLimiters.ai,
    validate(describeSchema),
    controller.describe,
  );

  return router;
}
