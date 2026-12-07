import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createMerchAdminController } from './merch.admin.controller.js';
import {
  createDealBlockSchema,
  createPromoSchema,
  reorderSchema,
  toggleActiveSchema,
  updateDealBlockSchema,
  updatePromoSchema,
} from './merch.validation.js';

/** The promo cards: what the rail and the merchandising slot are made of. */
export function createPromoAdminRouter({ service }) {
  const router = Router();
  const controller = createMerchAdminController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/', controller.listPromos);
  router.post('/', validate(createPromoSchema), controller.createPromo);
  // The order is the list, so it is its own write rather than a field to patch
  // one row at a time.
  router.post('/reorder', validate(reorderSchema), controller.reorderPromos);
  router.patch('/:id', validate(updatePromoSchema), controller.updatePromo);
  router.post('/:id/active', validate(toggleActiveSchema), controller.togglePromo);

  return router;
}

/** The merchandising shelves. Deleting is deliberately absent: isActive covers it. */
export function createDealBlockAdminRouter({ service }) {
  const router = Router();
  const controller = createMerchAdminController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/', controller.listBlocks);
  router.post('/', validate(createDealBlockSchema), controller.createBlock);
  router.post('/reorder', validate(reorderSchema), controller.reorderBlocks);
  router.patch('/:id', validate(updateDealBlockSchema), controller.updateBlock);
  router.post('/:id/active', validate(toggleActiveSchema), controller.toggleBlock);

  return router;
}
