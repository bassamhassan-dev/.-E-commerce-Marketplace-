import { Router } from 'express';
import { z } from 'zod';

import { validate } from '../../shared/middleware/validate.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { createWishlistController } from './wishlist.controller.js';

const productIdSchema = z.object({
  params: z.object({ productId: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id') }),
});

/**
 * A wishlist belongs to the account reading it: there is no id in the path for
 * whose list it is, because the token answers that.
 */
export function createWishlistRouter({ service }) {
  const router = Router();
  const controller = createWishlistController(service);

  router.use(requireAuth);

  router.get('/', controller.list);
  router.post('/:productId', validate(productIdSchema), controller.add);
  router.delete('/:productId', validate(productIdSchema), controller.remove);

  return router;
}
