import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createProductController } from './product.controller.js';
import { adminListSchema, hideProductSchema, productIdSchema } from './product.validation.js';

export function createProductAdminRouter({ service }) {
  const router = Router();
  const controller = createProductController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/', validate(adminListSchema), controller.listForAdmin);
  router.post('/:id/hide', validate(hideProductSchema), controller.hide);
  router.post('/:id/restore', validate(productIdSchema), controller.restore);

  return router;
}
