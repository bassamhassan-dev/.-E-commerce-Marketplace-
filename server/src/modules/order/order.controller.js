import { AppError } from '../../shared/errors/app-error.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeOwnReview } from '../review/review.serializer.js';
import { SELLER_ORDER_STATUS } from './order.states.js';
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

/**
 * The order with its timeline, and - when the review service is asked - the
 * buyer's review of it.
 *
 * `review` is left undefined by callers that have no business seeing it (the
 * seller's and the admin's order screens), so their payload does not grow a
 * field they do not use.
 */
export function withTimeline(detail, review) {
  const payload = { ...serializeOrder(detail), timeline: serializeTimeline(detail.transitions) };

  if (review === undefined) return payload;

  return {
    ...payload,
    review: serializeOwnReview(review),
    // One review per order, and only after every part of it has arrived.
    reviewable: payload.status === SELLER_ORDER_STATUS.DELIVERED && !review,
  };
}

export function createOrderController(service, reviews) {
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

    /**
     * "Did the checkout I sent land?"
     *
     * The key answers with the order it made, or with null. A 200 either way: no
     * order under that key is a real answer to the question rather than a
     * missing resource, and it is what lets a client whose answer was lost say
     * "it failed" honestly instead of guessing.
     */
    lookup: asyncHandler(async (req, res) => {
      const detail = await service.findMineByKey({
        user: req.user,
        idempotencyKey: req.params.idempotencyKey,
      });

      return sendSuccess(res, { order: detail ? withTimeline(detail) : null });
    }),

    quote: asyncHandler(async (req, res) => {
      const { quote } = await service.quote({
        user: req.user,
        governorate: req.body.governorate,
        couponCode: req.body.couponCode,
      });

      return sendSuccess(res, { quote: serializeQuote(quote) });
    }),

    list: asyncHandler(async (req, res) => {
      const { orders, meta } = await service.listMine({
        user: req.user,
        page: req.query.page,
        limit: req.query.limit,
      });

      const reviewMap = await reviews.forOrders({
        customer: req.user,
        orderIds: orders.map((row) => row.order._id),
      });

      return sendSuccess(
        res,
        {
          orders: orders.map((row) => ({
            ...serializeOrderSummary(row),
            reviewed: reviewMap.has(String(row.order._id)),
          })),
        },
        { meta },
      );
    }),

    get: asyncHandler(async (req, res) => {
      const detail = await service.getMine({ user: req.user, orderId: req.params.id });
      const review = await reviews.forOrder({
        customer: req.user,
        orderId: detail.order._id,
      });

      return sendSuccess(res, { order: withTimeline(detail, review) });
    }),

    cancel: asyncHandler(async (req, res) => {
      const detail = await service.cancelMine({
        user: req.user,
        orderId: req.params.id,
        reason: req.body.reason,
      });
      const review = await reviews.forOrder({
        customer: req.user,
        orderId: detail.order._id,
      });

      return sendSuccess(res, { order: withTimeline(detail, review) });
    }),
  };
}
