import { AppError } from '../../shared/errors/app-error.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { Store } from './store.model.js';
import { STORE_STATUS } from './seller.states.js';

/**
 * The gate for everything that sells. No store means the seller was never
 * approved; a store that is not active means selling is paused. Product and
 * order routes put this in front of the handler.
 */
export function requireActiveStore({ attachAs = 'store' } = {}) {
  return asyncHandler(async (req, _res, next) => {
    const store = await Store.findOne({ owner: req.user?.id ?? req.user?._id });

    if (!store) throw new AppError('SELLER_NOT_APPROVED', 'You do not have a store yet');

    if (store.status !== STORE_STATUS.ACTIVE) {
      throw new AppError('STORE_NOT_ACTIVE', `Your store is "${store.status}", selling is paused`);
    }

    req[attachAs] = store;
    next();
  });
}
