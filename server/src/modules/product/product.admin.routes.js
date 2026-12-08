import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
import { createProductController } from './product.controller.js';
import { adminListSchema, hideProductSchema, productIdSchema } from './product.validation.js';

export function createProductAdminRouter({ service }) {
  const router = Router();
  const controller = createProductController(service);

  router.use(requireAuth);

  router.get(
    '/',
    requirePermission(PERMISSIONS.CATALOG_READ),
    validate(adminListSchema),
    controller.listForAdmin,
  );
  router.post(
    '/:id/hide',
    requirePermission(PERMISSIONS.CATALOG_WRITE),
    validate(hideProductSchema),
    controller.hide,
  );
  router.post(
    '/:id/restore',
    requirePermission(PERMISSIONS.CATALOG_WRITE),
    validate(productIdSchema),
    controller.restore,
  );

  return router;
}
