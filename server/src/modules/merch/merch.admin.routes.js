import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createMerchAdminController } from './merch.admin.controller.js';
import {
  createDealBlockSchema,
  createPromoSchema,
  reorderSchema,
  saveBrandWindowSchema,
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
  // A card's photo comes in the same way a product's does: a signed direct
  // upload, so the bytes never touch this server.
  router.post('/images/signature', controller.promoImageSignature);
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
  // The same resolution the list shows, asked for a shelf nobody saved yet.
  router.post('/preview', validate(createDealBlockSchema), controller.previewBlock);
  router.patch('/:id', validate(updateDealBlockSchema), controller.updateBlock);
  router.post('/:id/active', validate(toggleActiveSchema), controller.toggleBlock);

  return router;
}

/** الشباك: one row, one switch, one line. There is no list and no order here. */
export function createBrandWindowAdminRouter({ service }) {
  const router = Router();
  const controller = createMerchAdminController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/', controller.readWindow);
  router.patch('/', validate(saveBrandWindowSchema), controller.saveWindow);

  return router;
}
