import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { createMerchController } from './merch.controller.js';
import { publicPromoListSchema } from './merch.validation.js';

/** The promo cards an admin wrote, for one slot on the storefront. */
export function createPromoPublicRouter({ service }) {
  const router = Router();
  const controller = createMerchController(service);

  router.get('/', validate(publicPromoListSchema), controller.promos);

  return router;
}

/** The merchandising shelves, already resolved against the live catalogue. */
export function createMerchPublicRouter({ service }) {
  const router = Router();
  const controller = createMerchController(service);

  router.get('/', controller.sections);
  // الشباك: not a shelf, so it is its own read rather than a row in the list.
  router.get('/window', controller.window);
  // The strip: the newest products and the real counts, counted per request.
  router.get('/strip', controller.strip);
  // الشارع: one door per shop, each with the product that stands in it.
  router.get('/street', controller.street);

  return router;
}
