import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeSellerOrder, serializeTimeline } from './order.serializer.js';

/**
 * A seller sees their own seller orders, and of the parent order only its
 * number: the other stores in the same basket, the other totals and the other
 * parcels are none of their business.
 */
export function createSellerOrderController(service) {
  return {
    list: asyncHandler(async (req, res) => {
      const { sellerOrders, meta } = await service.listForStore({
        store: req.store,
        status: req.query.status,
        paymentStatus: req.query.paymentStatus,
        q: req.query.q,
        from: req.query.from,
        to: req.query.to,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(
        res,
        {
          orders: sellerOrders.map(({ sellerOrder, order }) => ({
            ...serializeSellerOrder(sellerOrder),
            order: order ? { id: String(order._id), number: order.number } : null,
          })),
        },
        { meta },
      );
    }),

    get: asyncHandler(async (req, res) => {
      const { sellerOrder, shipment, tracking, transitions, order } = await service.getForStore({
        store: req.store,
        sellerOrderId: req.params.id,
      });

      return sendSuccess(res, {
        order: {
          ...serializeSellerOrder(sellerOrder, shipment, tracking),
          parentOrder: order
            ? { id: String(order._id), number: order.number, note: order.note ?? null }
            : null,
          timeline: serializeTimeline(transitions),
        },
      });
    }),

    transition: asyncHandler(async (req, res) => {
      const { sellerOrder, shipment, tracking, transitions } = await service.transition({
        sellerOrderId: req.params.id,
        to: req.body.to,
        actor: req.user,
        role: 'seller',
        reason: req.body.reason,
        shipping: {
          shippingCompany: req.body.shippingCompany,
          trackingNumber: req.body.trackingNumber,
        },
        collectedAmount: req.body.collectedAmount,
        store: req.store,
      });

      return sendSuccess(res, {
        order: {
          ...serializeSellerOrder(sellerOrder, shipment, tracking),
          timeline: serializeTimeline(transitions),
        },
      });
    }),

    recordTracking: asyncHandler(async (req, res) => {
      const { sellerOrder, shipment, tracking, transitions } = await service.recordTracking({
        sellerOrderId: req.params.id,
        store: req.store,
        actor: req.user,
        role: 'seller',
        input: req.body,
      });

      return sendSuccess(
        res,
        {
          order: {
            ...serializeSellerOrder(sellerOrder, shipment, tracking),
            timeline: serializeTimeline(transitions),
          },
        },
        { status: 201 },
      );
    }),
  };
}
