import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
import { createCategoryController } from './category.controller.js';
import {
  categoryIdSchema,
  createCategorySchema,
  updateCategorySchema,
} from './category.validation.js';

/**
 * The category tree, as the admin sees it: drafts and hidden branches included.
 * Every route names the capability it needs; which roles hold it is decided in
 * shared/constants/permissions.js, not here.
 */
export function createCategoryAdminRouter({ service }) {
  const router = Router();
  const controller = createCategoryController(service);

  router.use(requireAuth);

  router.get('/', requirePermission(PERMISSIONS.CATALOG_READ), controller.listForAdmin);
  router.post(
    '/',
    requirePermission(PERMISSIONS.CATALOG_WRITE),
    validate(createCategorySchema),
    controller.create,
  );
  router.patch(
    '/:id',
    requirePermission(PERMISSIONS.CATALOG_WRITE),
    validate(updateCategorySchema),
    controller.update,
  );
  router.delete(
    '/:id',
    requirePermission(PERMISSIONS.CATALOG_WRITE),
    validate(categoryIdSchema),
    controller.remove,
  );

  return router;
}
