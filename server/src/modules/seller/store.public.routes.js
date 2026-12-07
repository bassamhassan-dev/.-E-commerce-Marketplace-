import { Router } from 'express';

import { AppError } from '../../shared/errors/app-error.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeStore } from './seller.serializer.js';
import { STORE_STATUS } from './seller.states.js';
import { Store } from './store.model.js';

/**
 * A storefront card, including its shipping price list: a buyer needs the
 * shipping cost before checkout, and that is public information.
 */
export function createStorePublicRouter() {
  const router = Router();

  router.get(
    '/:slug',
    asyncHandler(async (req, res) => {
      const store = await Store.findOne({ slug: req.params.slug, status: STORE_STATUS.ACTIVE });

      if (!store) throw new AppError('NOT_FOUND', 'Store not found');

      return sendSuccess(res, { store: serializeStore(store) });
    }),
  );

  return router;
}
