import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';

export function createWishlistController(service) {
  return {
    list: asyncHandler(async (req, res) => {
      const { products, count } = await service.read({ user: req.user });

      return sendSuccess(res, { products, count });
    }),

    add: asyncHandler(async (req, res) => {
      const { products, count } = await service.add({
        user: req.user,
        productId: req.params.productId,
      });

      return sendSuccess(res, { products, count });
    }),

    remove: asyncHandler(async (req, res) => {
      const { products, count } = await service.remove({
        user: req.user,
        productId: req.params.productId,
      });

      return sendSuccess(res, { products, count });
    }),
  };
}
