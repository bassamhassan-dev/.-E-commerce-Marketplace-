import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { recordAuditEntry } from '../audit/audit-log.service.js';
import { serializeSellerOrder, serializeTimeline } from './order.serializer.js';

export function createAdminOrderController(service) {
  return {
    list: asyncHandler(async (req, res) => {
      const { sellerOrders, meta } = await service.listForAdmin({
        status: req.query.status,
        paymentStatus: req.query.paymentStatus,
        store: req.query.store,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(
        res,
        {
          orders: sellerOrders.map(({ sellerOrder, order }) => ({
            ...serializeSellerOrder(sellerOrder),
            order: order
              ? {
                  id: String(order._id),
                  number: order.number,
                  customer: order.customer
                    ? { id: String(order.customer._id), name: order.customer.name }
                    : null,
                }
              : null,
          })),
        },
        { meta },
      );
    }),

    get: asyncHandler(async (req, res) => {
      const { sellerOrder, shipment, tracking, transitions, order } = await service.getForAdmin({
        sellerOrderId: req.params.id,
      });

      return sendSuccess(res, {
        order: {
          ...serializeSellerOrder(sellerOrder, shipment, tracking),
          parentOrder: order
            ? {
                id: String(order._id),
                number: order.number,
                note: order.note ?? null,
                address: order.address,
                customer: order.customer
                  ? {
                      id: String(order.customer._id),
                      name: order.customer.name,
                      email: order.customer.email,
                    }
                  : null,
              }
            : null,
          timeline: serializeTimeline(transitions),
        },
      });
    }),

    /** An admin change is a bypass, so it is recorded: one audit entry per transition. */
    transition: asyncHandler(async (req, res) => {
      const { sellerOrder, shipment, tracking, transitions } = await service.transition({
        sellerOrderId: req.params.id,
        to: req.body.to,
        actor: req.user,
        role: 'admin',
        reason: req.body.reason,
        shipping: {
          shippingCompany: req.body.shippingCompany,
          trackingNumber: req.body.trackingNumber,
        },
        collectedAmount: req.body.collectedAmount,
      });

      await recordAuditEntry({
        actor: req.user,
        action: `order.transition.${req.body.to}`,
        resourceType: 'sellerOrder',
        resourceId: sellerOrder._id,
        method: req.method,
        path: req.originalUrl,
        requestId: req.id,
        ip: req.ip,
        metadata: { from: transitions.at(-1)?.from ?? null, reason: req.body.reason ?? null },
      });

      return sendSuccess(res, {
        order: {
          ...serializeSellerOrder(sellerOrder, shipment, tracking),
          timeline: serializeTimeline(transitions),
        },
      });
    }),
  };
}
