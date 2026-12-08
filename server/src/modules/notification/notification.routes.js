import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { createNotificationController } from './notification.controller.js';
import { listNotificationsSchema, notificationIdSchema } from './notification.validation.js';

/** A customer's own inbox. Every route is scoped to the signed-in account. */
export function createNotificationRouter({ service, badges = null }) {
  const router = Router();
  const controller = createNotificationController(service, badges);

  router.use(requireAuth);

  router.get('/', validate(listNotificationsSchema), controller.list);
  router.get('/unread-count', controller.unreadCount);
  router.get('/badges', controller.badges);
  router.post('/read-all', controller.readAll);
  router.post('/:id/read', validate(notificationIdSchema), controller.read);

  return router;
}
