import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { createOrderController } from './order.controller.js';
import {
  cancelOrderSchema,
  checkoutSchema,
  listMineSchema,
  orderIdSchema,
} from './order.validation.js';

/** A buyer's own orders. Whatever the account's role, an order is its own. */
export function createOrderRouter({ service }) {
  const router = Router();
  const controller = createOrderController(service);

  router.use(requireAuth);

  router.post('/', validate(checkoutSchema), controller.checkout);
  router.get('/', validate(listMineSchema), controller.list);
  router.get('/:id', validate(orderIdSchema), controller.get);
  router.post('/:id/cancel', validate(cancelOrderSchema), controller.cancel);

  return router;
}
