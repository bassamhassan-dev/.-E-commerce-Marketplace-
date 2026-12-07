import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { attachUserIfSignedIn } from '../auth/auth.middleware.js';
import { createFeedbackController } from './feedback.controller.js';
import { createFeedbackSchema } from './feedback.validation.js';

/**
 * One route, and a visitor may use it: feedback about the site is exactly the
 * message someone sends before they have an account. A signed-in sender's
 * message is tied to their account instead of an address they typed.
 */
export function createFeedbackRouter({ service, rateLimiters }) {
  const router = Router();
  const controller = createFeedbackController(service);

  router.post(
    '/',
    rateLimiters.feedback,
    attachUserIfSignedIn,
    validate(createFeedbackSchema),
    controller.create,
  );

  return router;
}
