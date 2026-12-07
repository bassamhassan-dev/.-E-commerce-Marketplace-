import { money } from '../../shared/money/index.js';

export function serializeEntry(entry) {
  return {
    id: String(entry._id),
    type: entry.type,
    seller: String(entry.seller),
    order: entry.order ? String(entry.order) : null,
    sellerOrder: entry.sellerOrder ? String(entry.sellerOrder) : null,
    amount: money(entry.amount),
    currency: entry.currency,
    lines: entry.lines.map((line) => ({
      account: line.account,
      debit: money(line.debit),
      credit: money(line.credit),
    })),
    memo: entry.memo ?? null,
    reversalOf: entry.reversalOf ? String(entry.reversalOf) : null,
    actorRole: entry.actorRole ?? null,
    occurredAt: entry.occurredAt,
    createdAt: entry.createdAt,
  };
}

export function serializeCommissionRate(rate) {
  return {
    id: String(rate._id),
    seller: String(rate.seller),
    rateBps: rate.rateBps,
    percent: rate.rateBps / 100,
    effectiveFrom: rate.effectiveFrom,
    note: rate.note ?? null,
    createdAt: rate.createdAt,
  };
}

export function serializeRemittance(remittance) {
  return {
    id: String(remittance._id),
    sellerOrder: String(remittance.sellerOrder),
    order: String(remittance.order),
    amount: money(remittance.amount),
    collectedAmount: money(remittance.collectedAmount),
    reference: remittance.reference,
    remittedAt: remittance.remittedAt,
    status: remittance.status,
    reviewedAt: remittance.reviewedAt ?? null,
    reviewNote: remittance.reviewNote ?? null,
    createdAt: remittance.createdAt,
  };
}

export function serializeCommissionPayment(payment) {
  return {
    id: String(payment._id),
    seller: String(payment.seller),
    amount: money(payment.amount),
    reference: payment.reference,
    paidAt: payment.paidAt,
    note: payment.note ?? null,
    createdAt: payment.createdAt,
  };
}

/** Money always travels with its currency, and an age travels next to an amount. */
function serializeBucket(bucket) {
  return { amount: money(bucket.amount), orders: bucket.orders };
}

export function serializeDues(dues) {
  return {
    withCourier: serializeBucket(dues.withCourier),
    disputed: serializeBucket(dues.disputed),
    claimedBySeller: serializeBucket(dues.claimedBySeller),
    owedToSeller: serializeBucket(dues.owedToSeller),
    aging: dues.aging.map((bucket) => ({
      bucket: bucket.bucket,
      amount: money(bucket.amount),
      orders: bucket.orders,
    })),
    oldest: dues.oldest
      ? {
          sellerOrderId: dues.oldest.sellerOrderId,
          number: dues.oldest.number,
          paymentStatus: dues.oldest.paymentStatus,
          collectedAt: dues.oldest.collectedAt,
          ageDays: dues.oldest.ageDays,
          amount: money(dues.oldest.amount),
        }
      : null,
    orders: dues.orders.map((order) => ({
      sellerOrderId: order.sellerOrderId,
      number: order.number,
      paymentStatus: order.paymentStatus,
      collectedAt: order.collectedAt,
      ageDays: order.ageDays,
      amount: money(order.amount),
    })),
  };
}

export function serializeDuesBySeller({ sellers, totals }) {
  return {
    sellers: sellers.map((row) => ({
      seller: row.seller,
      owedToSeller: serializeBucket(row.owedToSeller),
      withCourier: serializeBucket(row.withCourier),
      disputed: serializeBucket(row.disputed),
      claimedBySeller: serializeBucket(row.claimedBySeller),
      oldestAgeDays: row.oldestAgeDays,
    })),
    totals: serializeDues(totals),
  };
}
