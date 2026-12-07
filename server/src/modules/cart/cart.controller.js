import { money } from '../../shared/money/index.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';

function serializeCart(cart) {
  return {
    items: cart.items.map((item) => ({
      ...item,
      unitPrice: money(item.unitPrice),
      lineTotal: money(item.lineTotal),
    })),
    summary: { ...cart.summary, subtotal: money(cart.summary.subtotal) },
  };
}

export function createCartController(service) {
  return {
    get: asyncHandler(async (req, res) => {
      const cart = await service.getCart({ user: req.user });

      return sendSuccess(res, { cart: serializeCart(cart) });
    }),

    addItem: asyncHandler(async (req, res) => {
      const cart = await service.addItem({ user: req.user, data: req.body });

      return sendSuccess(res, { cart: serializeCart(cart) }, { status: 201 });
    }),

    updateItem: asyncHandler(async (req, res) => {
      const cart = await service.updateItem({
        user: req.user,
        itemId: req.params.itemId,
        quantity: req.body.quantity,
      });

      return sendSuccess(res, { cart: serializeCart(cart) });
    }),

    removeItem: asyncHandler(async (req, res) => {
      const cart = await service.removeItem({ user: req.user, itemId: req.params.itemId });

      return sendSuccess(res, { cart: serializeCart(cart) });
    }),

    clear: asyncHandler(async (req, res) => {
      const cart = await service.clear({ user: req.user });

      return sendSuccess(res, { cart: serializeCart(cart) });
    }),
  };
}
