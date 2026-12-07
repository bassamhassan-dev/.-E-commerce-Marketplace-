import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createUserAdminController } from './user.admin.controller.js';
import {
  changeRoleSchema,
  listUsersSchema,
  suspendUserSchema,
  userIdSchema,
} from './user.admin.validation.js';

/** The accounts list and the four controls the admin has over one account. */
export function createUserAdminRouter({ service }) {
  const router = Router();
  const controller = createUserAdminController({ service });

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/', validate(listUsersSchema), controller.list);
  router.post('/:id/suspend', validate(suspendUserSchema), controller.suspend);
  router.post('/:id/reactivate', validate(userIdSchema), controller.reactivate);
  router.post('/:id/role', validate(changeRoleSchema), controller.changeRole);
  router.delete('/:id', validate(userIdSchema), controller.remove);

  return router;
}
