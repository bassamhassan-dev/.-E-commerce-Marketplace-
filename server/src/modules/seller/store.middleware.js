import { AppError } from '../../shared/errors/app-error.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { Store } from './store.model.js';
import { STORE_STATUS } from './seller.states.js';

function ownerId(req) {
  return req.user?.id ?? req.user?._id;
}

/**
 * Loads the seller's store without asking whether it may sell right now.
 * Order routes use this one: a store that was suspended still has to see and
 * close the orders it already took, or the buyers are left with orders nobody
 * can finish. Selling routes use requireActiveStore below.
 */
export function requireStore({ attachAs = 'store' } = {}) {
  const guard = asyncHandler(async (req, _res, next) => {
    const store = await Store.findOne({ owner: ownerId(req) });

    if (!store) throw new AppError('SELLER_NOT_APPROVED', 'You do not have a store yet');

    req[attachAs] = store;
    next();
  });

  guard.docs = { store: 'any' };
  return guard;
}

/**
 * The gate for everything that sells. No store means the seller was never
 * approved; a store that is not active means selling is paused. Product routes
 * put this in front of the handler.
 */
export function requireActiveStore({ attachAs = 'store' } = {}) {
  const guard = asyncHandler(async (req, _res, next) => {
    const store = await Store.findOne({ owner: ownerId(req) });

    if (!store) throw new AppError('SELLER_NOT_APPROVED', 'You do not have a store yet');

    if (store.status !== STORE_STATUS.ACTIVE) {
      throw new AppError('STORE_NOT_ACTIVE', `Your store is "${store.status}", selling is paused`);
    }

    req[attachAs] = store;
    next();
  });

  guard.docs = { store: 'active' };
  return guard;
}
