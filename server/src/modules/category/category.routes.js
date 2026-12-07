import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { createCategoryController } from './category.controller.js';
import { categorySlugSchema } from './category.validation.js';

/** The public catalog: what a visitor may browse without an account. */
export function createCategoryRouter({ service }) {
  const router = Router();
  const controller = createCategoryController(service);

  router.get('/', controller.tree);
  router.get('/:slug', validate(categorySlugSchema), controller.getBySlug);

  return router;
}
