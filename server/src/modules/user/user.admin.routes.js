import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
import { createUserAdminController } from './user.admin.controller.js';
import {
  changeRoleSchema,
  listUsersSchema,
  setPermissionsSchema,
  suspendUserSchema,
  userIdSchema,
} from './user.admin.validation.js';

/**
 * The accounts list and the four controls the admin has over one account.
 * Changing a role asks for USERS_ROLES, not USERS_WRITE: whoever may suspend
 * an account is not automatically whoever may promote one.
 */
export function createUserAdminRouter({ service }) {
  const router = Router();
  const controller = createUserAdminController({ service });

  router.use(requireAuth);

  router.get(
    '/',
    requirePermission(PERMISSIONS.USERS_READ),
    validate(listUsersSchema),
    controller.list,
  );
  router.patch(
    '/:id/permissions',
    requirePermission(PERMISSIONS.USERS_ROLES),
    validate(setPermissionsSchema),
    controller.setPermissions,
  );
  router.post(
    '/:id/suspend',
    requirePermission(PERMISSIONS.USERS_WRITE),
    validate(suspendUserSchema),
    controller.suspend,
  );
  router.post(
    '/:id/reactivate',
    requirePermission(PERMISSIONS.USERS_WRITE),
    validate(userIdSchema),
    controller.reactivate,
  );
  router.post(
    '/:id/role',
    requirePermission(PERMISSIONS.USERS_ROLES),
    validate(changeRoleSchema),
    controller.changeRole,
  );
  router.delete(
    '/:id',
    requirePermission(PERMISSIONS.USERS_WRITE),
    validate(userIdSchema),
    controller.remove,
  );

  return router;
}
