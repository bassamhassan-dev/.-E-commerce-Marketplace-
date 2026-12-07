import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { createCartController } from './cart.controller.js';
import { addCartItemSchema, cartItemIdSchema, updateCartItemSchema } from './cart.validation.js';

/**
 * A cart belongs to the account that owns it, whatever its role: a seller
 * buying from another seller is still a buyer here.
 */
export function createCartRouter({ service }) {
  const router = Router();
  const controller = createCartController(service);

  router.use(requireAuth);

  router.get('/', controller.get);
  router.post('/items', validate(addCartItemSchema), controller.addItem);
  router.patch('/items/:itemId', validate(updateCartItemSchema), controller.updateItem);
  router.delete('/items/:itemId', validate(cartItemIdSchema), controller.removeItem);
  router.delete('/', controller.clear);

  return router;
}
