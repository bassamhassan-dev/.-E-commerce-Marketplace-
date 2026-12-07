import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { requireActiveStore } from '../seller/store.middleware.js';
import { createProductController } from './product.controller.js';
import {
  addImageSchema,
  addVariantSchema,
  createProductSchema,
  listMineSchema,
  listMovementsSchema,
  lowStockSchema,
  productIdSchema,
  removeImageSchema,
  setStockSchema,
  updateProductSchema,
  updateVariantSchema,
  variantParamsSchema,
} from './product.validation.js';

/** Everything a seller does to their own catalog. Selling needs an active store. */
export function createProductRouter({ service }) {
  const router = Router();
  const controller = createProductController(service);

  router.use(requireAuth, requireRole(ROLES.SELLER), requireActiveStore());

  router.get('/', validate(listMineSchema), controller.listMine);
  router.post('/', validate(createProductSchema), controller.create);

  // Before /:id on purpose: Express matches in order, and "low-stock" is not an id.
  router.get('/low-stock', validate(lowStockSchema), controller.lowStock);
  router.get('/:id', validate(productIdSchema), controller.getMine);
  router.patch('/:id', validate(updateProductSchema), controller.update);
  router.post('/:id/publish', validate(productIdSchema), controller.publish);
  router.post('/:id/unpublish', validate(productIdSchema), controller.unpublish);

  router.post('/:id/variants', validate(addVariantSchema), controller.addVariant);
  router.patch('/:id/variants/:variantId', validate(updateVariantSchema), controller.updateVariant);
  router.delete(
    '/:id/variants/:variantId',
    validate(variantParamsSchema),
    controller.removeVariant,
  );
  router.post('/:id/variants/:variantId/stock', validate(setStockSchema), controller.setStock);
  router.get('/:id/movements', validate(listMovementsSchema), controller.listMovements);

  router.post('/:id/images/signature', validate(productIdSchema), controller.imageSignature);
  router.post('/:id/images', validate(addImageSchema), controller.addImage);
  router.delete('/:id/images', validate(removeImageSchema), controller.removeImage);

  return router;
}
