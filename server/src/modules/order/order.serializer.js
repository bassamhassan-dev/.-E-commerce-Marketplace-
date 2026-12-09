import { money, sumMoney } from '../../shared/money/index.js';
import { SELLER_ORDER_STATUS, computeParentStatus } from './order.states.js';
import { governorateName } from '../../shared/geo/governorates.js';

function serializeAddress(address) {
  return {
    recipientName: address.recipientName,
    phone: address.phone,
    governorate: address.governorate,
    // The slug is what shipping prices are keyed by; the name is what a seller reads.
    governorateName: governorateName(address.governorate),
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
    // The item's own id: a return and the 14-day window point at one line.
    id: item._id ? String(item._id) : null,
    productId: String(item.product),
    variantId: String(item.variantId),
    name: { ar: item.name?.ar ?? null, en: item.name?.en ?? null },
    sku: item.sku,
    attributes:
      item.attributes instanceof Map
        ? Object.fromEntries(item.attributes)
        : { ...(item.attributes ?? {}) },
    image: item.image ?? null,
    unitPrice: money(item.unitPriceMinor),
    quantity: item.quantity,
    discount: money(item.discountMinor ?? 0),
    lineTotal: money(item.lineTotalMinor),
  };
}

function quoteItem(line) {
  return serializeItem({
    product: line.product._id,
    variantId: line.variant._id,
    name: line.product.name,
    sku: line.variant.sku,
    attributes: line.variant.attributes,
    image: line.product.images?.[0]?.url ?? null,
    unitPriceMinor: line.unitPriceMinor,
    quantity: line.quantity,
    discountMinor: line.discountMinor,
    lineTotalMinor: line.lineTotalMinor,
  });
}

/**
 * A priced cart for one governorate: the numbers the checkout will charge,
 * without the order. Store rates are charged as the store sets them; nothing
 * zeroes a fee here.
 */
export function serializeQuote(quote) {
  const subtotal = sumMoney(quote.stores.map((store) => store.subtotal));
  const shippingTotal = sumMoney(quote.stores.map((store) => store.shippingFee));
  const items = quote.stores.flatMap((store) => store.items);
  // The coupon is already priced against this subtotal by the service, with the
  // same function the checkout uses: the page shows this number, it never
  // works one out for itself.
  const discountMinor = quote.coupon?.discountMinor ?? 0;

  return {
    governorate: quote.governorate,
    itemCount: items.reduce((count, line) => count + line.quantity, 0),
    subtotal: money(subtotal),
    shippingTotal: money(shippingTotal),
    taxMinor: money(0),
    discount: money(discountMinor),
    coupon: quote.coupon ? { code: quote.coupon.code, discount: money(discountMinor) } : null,
    couponError: quote.couponError ?? null,
    grandTotal: money(subtotal + shippingTotal - discountMinor),
    stores: quote.stores.map((group) => ({
      store: {
        id: String(group.store._id),
        /* A store's name is one string, the way the seller order and the
           order list already send it. Wrapping it as a localized pair sent
           {ar: null, en: null} for every store, so the buyer's summary showed
           the same fallback name on every group. */
        name: group.store.name ?? null,
        slug: group.store.slug,
      },
      subtotal: money(group.subtotal),
      shippingFee: money(group.shippingFee),
      // The store's own promise, or null when it has not made one (OPEN-07).
      deliveryDays: group.deliveryDays ?? null,
      items: group.items.map(quoteItem),
    })),
    unavailable: quote.unavailable.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      message: item.message,
    })),
  };
}

export function serializeTrackingEvent(event) {
  return {
    id: String(event._id),
    status: event.status,
    note: event.note ?? null,
    location: event.location ?? null,
    source: event.source,
    occurredAt: event.occurredAt,
  };
}

export function serializeShipment(shipment, tracking = []) {
  if (!shipment) return null;

  return {
    id: String(shipment._id),
    status: shipment.status,
    governorate: shipment.governorate,
    shippingFee: money(shipment.shippingFee),
    shippingCompany: shipment.shippingCompany ?? null,
    trackingNumber: shipment.trackingNumber ?? null,
    trackingUrl: shipment.trackingUrl ?? null,
    trackingStatus: shipment.trackingStatus ?? null,
    trackingUpdatedAt: shipment.trackingUpdatedAt ?? null,
    tracking: tracking.map(serializeTrackingEvent),
    shippedAt: shipment.shippedAt ?? null,
    deliveredAt: shipment.deliveredAt ?? null,
    failedReason: shipment.failedReason ?? null,
  };
}

/** One seller's part of the order, as that seller (and the buyer) sees it. */
export function serializeSellerOrder(sellerOrder, shipment = null, tracking = []) {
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
    taxMinor: money(sellerOrder.taxMinor ?? 0),
    total: money(sellerOrder.total),
    deliveryDuration: sellerOrder.deliveryDuration
      ? {
          minDays: sellerOrder.deliveryDuration.minDays ?? null,
          maxDays: sellerOrder.deliveryDuration.maxDays ?? null,
        }
      : null,
    commissionBase: money(sellerOrder.commissionBase),
    commissionRateBps: sellerOrder.commissionRateBps,
    commissionAmount: money(sellerOrder.commissionAmount),
    shippingAddress: sellerOrder.shippingAddress
      ? serializeAddress(sellerOrder.shippingAddress)
      : null,
    shipment: serializeShipment(shipment, tracking),
    // Present when the read populated it; the seller's order screen uses it to
    // open the conversation with the buyer.
    customer:
      sellerOrder.order && typeof sellerOrder.order === 'object' && sellerOrder.order.customer
        ? {
            id: String(sellerOrder.order.customer._id ?? sellerOrder.order.customer),
            name: sellerOrder.order.customer.name ?? null,
          }
        : null,
    contactPhone: sellerOrder.contactPhone ?? null,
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
export function serializeOrder({ order, sellerOrders = [], shipments = [], tracking = [] }) {
  const shipmentBySellerOrder = new Map(
    shipments.map((shipment) => [String(shipment.sellerOrder), shipment]),
  );

  const trackingByShipment = new Map();

  for (const event of tracking) {
    const key = String(event.shipment);
    trackingByShipment.set(key, [...(trackingByShipment.get(key) ?? []), event]);
  }

  return {
    id: String(order._id),
    number: order.number,
    status: computeParentStatus(sellerOrders.map((sellerOrder) => sellerOrder.status)),
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    itemsCount: order.itemsCount,
    subtotal: money(order.subtotal),
    shippingTotal: money(order.shippingTotal),
    taxMinor: money(order.taxMinor ?? 0),
    grandTotal: money(order.grandTotal),
    currency: order.currency,
    address: serializeAddress(order.address),
    contactPhone: order.contactPhone ?? null,
    customerEmail: order.customerEmail ?? null,
    note: order.note ?? null,
    sellers: sellerOrders.map((sellerOrder) => {
      const shipment = shipmentBySellerOrder.get(String(sellerOrder._id));

      return serializeSellerOrder(
        sellerOrder,
        shipment,
        shipment ? (trackingByShipment.get(String(shipment._id)) ?? []) : [],
      );
    }),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

/** What a list row needs: no items, no timeline, one line per seller. */
export function serializeOrderSummary({ order, sellerOrders = [] }) {
  // The parent's own totals follow the parts that are still alive (OPEN-08), so
  // a fully cancelled order reads as zero there. The buyer's list still has to
  // show what they ordered, and those amounts live on the seller orders.
  const orderedItemsCount = sellerOrders.reduce(
    (total, sellerOrder) =>
      total + (sellerOrder.items ?? []).reduce((count, item) => count + item.quantity, 0),
    0,
  );
  const orderedTotal = sumMoney(sellerOrders.map((sellerOrder) => sellerOrder.total ?? 0));

  return {
    id: String(order._id),
    number: order.number,
    status: computeParentStatus(sellerOrders.map((sellerOrder) => sellerOrder.status)),
    paymentStatus: order.paymentStatus,
    itemsCount: order.itemsCount,
    grandTotal: money(order.grandTotal),
    orderedItemsCount,
    orderedTotal: money(orderedTotal),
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
