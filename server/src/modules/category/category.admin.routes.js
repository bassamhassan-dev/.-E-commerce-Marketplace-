import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createCategoryController } from './category.controller.js';
import {
  categoryIdSchema,
  createCategorySchema,
  updateCategorySchema,
} from './category.validation.js';

export function createCategoryAdminRouter({ service }) {
  const router = Router();
  const controller = createCategoryController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/', controller.listForAdmin);
  router.post('/', validate(createCategorySchema), controller.create);
  router.patch('/:id', validate(updateCategorySchema), controller.update);
  router.delete('/:id', validate(categoryIdSchema), controller.remove);

  return router;
}
