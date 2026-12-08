import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
import { createAdminFeedbackController } from './feedback.controller.js';
import { listFeedbackSchema, updateFeedbackSchema } from './feedback.validation.js';

/**
 * The inbox for what people write to the site itself: a suggestion, a complaint,
 * a bug, a note about a page. Reading and moving a message through its states
 * are one permission, because the desk that reads them is the desk that answers
 * them.
 */
export function createAdminFeedbackRouter({ service }) {
  const router = Router();
  const controller = createAdminFeedbackController(service);

  router.use(requireAuth);

  router.get(
    '/',
    requirePermission(PERMISSIONS.MESSAGES_READ),
    validate(listFeedbackSchema),
    controller.list,
  );
  router.patch(
    '/:id',
    requirePermission(PERMISSIONS.MESSAGES_WRITE),
    validate(updateFeedbackSchema),
    controller.update,
  );

  return router;
}
