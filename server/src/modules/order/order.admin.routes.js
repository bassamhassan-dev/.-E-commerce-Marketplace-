import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createAdminOrderController } from './order.admin.controller.js';
import { adminListOrdersSchema, orderIdSchema, transitionSchema } from './order.validation.js';

/**
 * The admin's order desk, listed by seller order because that is the unit that
 * actually moves: one parent order can have three parcels in three states.
 */
export function createAdminOrderRouter({ service }) {
  const router = Router();
  const controller = createAdminOrderController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/', validate(adminListOrdersSchema), controller.list);
  router.get('/:id', validate(orderIdSchema), controller.get);
  router.post('/:id/transitions', validate(transitionSchema), controller.transition);

  return router;
}
