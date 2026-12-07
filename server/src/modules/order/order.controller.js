import { AppError } from '../../shared/errors/app-error.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import {
  serializeOrder,
  serializeOrderSummary,
  serializeQuote,
  serializeTimeline,
} from './order.serializer.js';

const MIN_KEY_LENGTH = 8;
const MAX_KEY_LENGTH = 200;

/**
 * The Idempotency-Key header is required, not optional. A checkout that can be
 * retried without one is a checkout that can create two orders for one cart.
 */
function idempotencyKeyFrom(req) {
  const key = (req.get('idempotency-key') ?? '').trim();

  if (key.length < MIN_KEY_LENGTH || key.length > MAX_KEY_LENGTH) {
    throw new AppError(
      'IDEMPOTENCY_KEY_REQUIRED',
      'Send an Idempotency-Key header, 8 to 200 characters, so a retry cannot create a second order',
    );
  }

  return key;
}

export function withTimeline(detail) {
  return { ...serializeOrder(detail), timeline: serializeTimeline(detail.transitions) };
}

export function createOrderController(service) {
  return {
    checkout: asyncHandler(async (req, res) => {
      const { order, replayed } = await service.checkout({
        user: req.user,
        idempotencyKey: idempotencyKeyFrom(req),
        data: req.body,
      });

      // 201 the first time, 200 for the replay of the same key: the body is the
      // same order either way.
      return sendSuccess(res, { order: withTimeline(order) }, { status: replayed ? 200 : 201 });
    }),

    quote: asyncHandler(async (req, res) => {
      const { quote } = await service.quote({
        user: req.user,
        governorate: req.body.governorate,
      });

      return sendSuccess(res, { quote: serializeQuote(quote) });
    }),

    list: asyncHandler(async (req, res) => {
      const { orders, meta } = await service.listMine({
        user: req.user,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(res, { orders: orders.map(serializeOrderSummary) }, { meta });
    }),

    get: asyncHandler(async (req, res) => {
      const detail = await service.getMine({ user: req.user, orderId: req.params.id });

      return sendSuccess(res, { order: withTimeline(detail) });
    }),

    cancel: asyncHandler(async (req, res) => {
      const detail = await service.cancelMine({
        user: req.user,
        orderId: req.params.id,
        reason: req.body.reason,
      });

      return sendSuccess(res, { order: withTimeline(detail) });
    }),
  };
}
