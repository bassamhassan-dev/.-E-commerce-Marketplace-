import { money } from '../../shared/money/index.js';
import { SELLER_ORDER_STATUS, computeParentStatus } from './order.states.js';

function serializeAddress(address) {
  return {
    recipientName: address.recipientName,
    phone: address.phone,
    governorate: address.governorate,
    city: address.city,
    street: address.street,
    building: address.building ?? null,
    floor: address.floor ?? null,
    apartment: address.apartment ?? null,
    notes: address.notes ?? null,
  };
}

function serializeItem(item) {
  return {
    productId: String(item.product),
    variantId: String(item.variantId),
    name: { ar: item.name?.ar ?? null, en: item.name?.en ?? null },
    sku: item.sku,
    attributes:
      item.attributes instanceof Map
        ? Object.fromEntries(item.attributes)
        : { ...(item.attributes ?? {}) },
    image: item.image ?? null,
    unitPrice: money(item.unitPrice),
    quantity: item.quantity,
    lineTotal: money(item.lineTotal),
  };
}

export function serializeShipment(shipment) {
  if (!shipment) return null;

  return {
    id: String(shipment._id),
    status: shipment.status,
    governorate: shipment.governorate,
    shippingFee: money(shipment.shippingFee),
    shippingCompany: shipment.shippingCompany ?? null,
    trackingNumber: shipment.trackingNumber ?? null,
    trackingUrl: shipment.trackingUrl ?? null,
    shippedAt: shipment.shippedAt ?? null,
    deliveredAt: shipment.deliveredAt ?? null,
    failedReason: shipment.failedReason ?? null,
  };
}

/** One seller's part of the order, as that seller (and the buyer) sees it. */
export function serializeSellerOrder(sellerOrder, shipment = null) {
  return {
    id: String(sellerOrder._id),
    number: sellerOrder.number,
    store: sellerOrder.store
      ? {
          id: String(sellerOrder.store._id ?? sellerOrder.store),
          name: sellerOrder.store.name ?? null,
          slug: sellerOrder.store.slug ?? null,
        }
      : null,
    status: sellerOrder.status,
    paymentStatus: sellerOrder.paymentStatus,
    items: (sellerOrder.items ?? []).map(serializeItem),
    itemCount: (sellerOrder.items ?? []).reduce((total, item) => total + item.quantity, 0),
    subtotal: money(sellerOrder.subtotal),
    shippingFee: money(sellerOrder.shippingFee),
    total: money(sellerOrder.total),
    commissionBase: money(sellerOrder.commissionBase),
    commissionRateBps: sellerOrder.commissionRateBps,
    commissionAmount: money(sellerOrder.commissionAmount),
    shippingAddress: sellerOrder.shippingAddress
      ? serializeAddress(sellerOrder.shippingAddress)
      : null,
    contactPhone: sellerOrder.contactPhone ?? null,
    shipment: serializeShipment(shipment),
    cancelledBy: sellerOrder.cancelledBy ?? null,
    cancelReason: sellerOrder.cancelReason ?? null,
    collectedAmount: money(sellerOrder.collectedAmount ?? 0),
    collectedAt: sellerOrder.collectedAt ?? null,
    createdAt: sellerOrder.createdAt,
    updatedAt: sellerOrder.updatedAt,
  };
}

/**
 * The parent order carries the computed status, never a stored one, so it can
 * never disagree with the parts it is made of.
 */
export function serializeOrder({ order, sellerOrders = [], shipments = [] }) {
  const shipmentBySellerOrder = new Map(
    shipments.map((shipment) => [String(shipment.sellerOrder), shipment]),
  );

  return {
    id: String(order._id),
    number: order.number,
    status: computeParentStatus(sellerOrders.map((sellerOrder) => sellerOrder.status)),
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    itemsCount: order.itemsCount,
    subtotal: money(order.subtotal),
    shippingTotal: money(order.shippingTotal),
    grandTotal: money(order.grandTotal),
    currency: order.currency,
    address: serializeAddress(order.address),
    contactPhone: order.contactPhone ?? null,
    customerEmail: order.customerEmail ?? null,
    note: order.note ?? null,
    sellers: sellerOrders.map((sellerOrder) =>
      serializeSellerOrder(sellerOrder, shipmentBySellerOrder.get(String(sellerOrder._id))),
    ),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

/** What a list row needs: no items, no timeline, one line per seller. */
export function serializeOrderSummary({ order, sellerOrders = [] }) {
  return {
    id: String(order._id),
    number: order.number,
    status: computeParentStatus(sellerOrders.map((sellerOrder) => sellerOrder.status)),
    paymentStatus: order.paymentStatus,
    itemsCount: order.itemsCount,
    grandTotal: money(order.grandTotal),
    currency: order.currency,
    sellerCount: sellerOrders.length,
    stores: sellerOrders
      .filter((sellerOrder) => sellerOrder.store?.name)
      .map((sellerOrder) => ({
        id: String(sellerOrder.store._id),
        name: sellerOrder.store.name,
        status: sellerOrder.status,
      })),
    createdAt: order.createdAt,
  };
}

export function serializeTimeline(transitions) {
  return transitions.map((transition) => ({
    from: transition.from,
    to: transition.to,
    actorRole: transition.actorRole,
    reason: transition.reason ?? null,
    at: transition.createdAt,
  }));
}

export { SELLER_ORDER_STATUS };
