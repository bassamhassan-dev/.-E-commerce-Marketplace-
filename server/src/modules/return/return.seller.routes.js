import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { requireStore } from '../seller/store.middleware.js';
import { createSellerReturnController } from './return.controller.js';
import {
  decideReturnSchema,
  listReturnsSchema,
  recordRefundSchema,
  returnIdSchema,
} from './return.validation.js';

/**
 * requireStore, not requireActiveStore: a suspended store cannot sell, but it
 * still has to answer the buyers who already paid.
 */
export function createSellerReturnRouter({ service }) {
  const router = Router();
  const controller = createSellerReturnController(service);

  router.use(requireAuth, requireRole(ROLES.SELLER), requireStore());

  router.get('/', validate(listReturnsSchema), controller.list);
  router.get('/:id', validate(returnIdSchema), controller.get);
  router.post('/:id/decision', validate(decideReturnSchema), controller.decide);
  router.post('/:id/refund', validate(recordRefundSchema), controller.recordRefund);

  return router;
}
