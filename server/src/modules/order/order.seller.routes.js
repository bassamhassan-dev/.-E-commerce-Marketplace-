import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { requireStore } from '../seller/store.middleware.js';
import { createSellerOrderController } from './order.seller.controller.js';
import {
  listSellerOrdersSchema,
  orderIdSchema,
  trackingEventSchema,
  transitionSchema,
} from './order.validation.js';

/**
 * requireStore, not requireActiveStore: a suspended store cannot sell, but it
 * still has to confirm, ship or cancel the orders it already has.
 */
export function createSellerOrderRouter({ service }) {
  const router = Router();
  const controller = createSellerOrderController(service);

  router.use(requireAuth, requireRole(ROLES.SELLER), requireStore());

  router.get('/', validate(listSellerOrdersSchema), controller.list);
  router.get('/:id', validate(orderIdSchema), controller.get);
  router.post('/:id/transitions', validate(transitionSchema), controller.transition);
  router.post('/:id/shipment/events', validate(trackingEventSchema), controller.recordTracking);

  return router;
}
