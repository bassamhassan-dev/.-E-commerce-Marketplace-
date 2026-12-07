import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { createReviewController } from './review.controller.js';
import { createReviewSchema, updateReviewSchema } from './review.validation.js';

/**
 * A review is written by the buyer of the order, and only by them: every route
 * here needs a session, and the service proves the order is theirs.
 */
export function createReviewRouter({ service }) {
  const router = Router();
  const controller = createReviewController(service);

  router.use(requireAuth);

  router.post('/', validate(createReviewSchema), controller.create);
  router.patch('/:id', validate(updateReviewSchema), controller.update);

  return router;
}
