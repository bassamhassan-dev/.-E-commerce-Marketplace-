import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { createProductController } from './product.controller.js';
import { publicListSchema, publicProductSchema } from './product.validation.js';

/** The catalog a visitor sees: published products from active stores only. */
export function createProductPublicRouter({ service }) {
  const router = Router();
  const controller = createProductController(service);

  router.get('/', validate(publicListSchema), controller.listPublic);
  router.get('/:slug', validate(publicProductSchema), controller.getPublic);

  return router;
}
