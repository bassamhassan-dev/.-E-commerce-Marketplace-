import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
import { createAdminReviewController } from './review.controller.js';
import { listReviewsSchema, moderateReviewSchema } from './review.validation.js';

/**
 * Moderation. A review is published when the buyer writes it, and hiding it is
 * a decision with a reason kept beside it - never a delete.
 */
export function createAdminReviewRouter({ service }) {
  const router = Router();
  const controller = createAdminReviewController(service);

  router.use(requireAuth);

  router.get(
    '/',
    requirePermission(PERMISSIONS.REVIEWS_READ),
    validate(listReviewsSchema),
    controller.list,
  );
  router.patch(
    '/:id',
    requirePermission(PERMISSIONS.REVIEWS_WRITE),
    validate(moderateReviewSchema),
    controller.moderate,
  );

  return router;
}
