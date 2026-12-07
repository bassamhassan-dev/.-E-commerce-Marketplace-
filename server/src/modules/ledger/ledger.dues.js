import { PAYMENT_STATUS } from '../order/order.states.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Age bands for money the courier chain still holds. The amount matters as much
 * as the age: a seller chasing a small sum for three weeks and one chasing a
 * large sum for three days are different problems, so both travel together.
 */
export const AGING_BUCKETS = Object.freeze([
  { key: '0-7', maxDays: 7 },
  { key: '8-14', maxDays: 14 },
  { key: '15-30', maxDays: 30 },
  { key: '31+', maxDays: Infinity },
]);

export function ageInDays(since, now = new Date()) {
  if (!since) return 0;

  return Math.max(0, Math.floor((now.getTime() - new Date(since).getTime()) / DAY_MS));
}

export function bucketKeyFor(ageDays) {
  return AGING_BUCKETS.find((bucket) => ageDays <= bucket.maxDays).key;
}

/**
 * What the courier chain still owes the seller, order by order, aged.
 *
 * `collected` is cash the courier took from the buyer and has not passed on.
 * `disputed` is the same money after an admin found a problem with the
 * transfer the seller claimed. `remitted` is money the seller says they have
 * already received, so it is counted but not aged: it is not owed any more.
 */
export function buildDues({ orders, refunded = new Map(), now = new Date() }) {
  const buckets = {
    [PAYMENT_STATUS.COLLECTED]: { amount: 0, orders: 0 },
    [PAYMENT_STATUS.DISPUTED]: { amount: 0, orders: 0 },
    [PAYMENT_STATUS.REMITTED]: { amount: 0, orders: 0 },
  };

  const aging = AGING_BUCKETS.map((bucket) => ({ bucket: bucket.key, amount: 0, orders: 0 }));
  const rows = [];

  for (const order of orders) {
    const amount = (order.collectedAmount ?? 0) - (refunded.get(String(order._id)) ?? 0);

    // A fully refunded order owes nothing, so it does not age.
    if (amount <= 0) continue;

    const ageDays = ageInDays(order.collectedAt, now);
    buckets[order.paymentStatus].amount += amount;
    buckets[order.paymentStatus].orders += 1;

    if (order.paymentStatus === PAYMENT_STATUS.REMITTED) continue;

    const index = AGING_BUCKETS.findIndex((bucket) => ageDays <= bucket.maxDays);
    aging[index].amount += amount;
    aging[index].orders += 1;

    rows.push({
      sellerOrderId: String(order._id),
      number: order.number,
      paymentStatus: order.paymentStatus,
      collectedAt: order.collectedAt ?? null,
      ageDays,
      amount,
    });
  }

  rows.sort((left, right) => right.ageDays - left.ageDays);

  return {
    withCourier: buckets[PAYMENT_STATUS.COLLECTED],
    disputed: buckets[PAYMENT_STATUS.DISPUTED],
    claimedBySeller: buckets[PAYMENT_STATUS.REMITTED],
    owedToSeller: {
      amount: buckets[PAYMENT_STATUS.COLLECTED].amount + buckets[PAYMENT_STATUS.DISPUTED].amount,
      orders: buckets[PAYMENT_STATUS.COLLECTED].orders + buckets[PAYMENT_STATUS.DISPUTED].orders,
    },
    aging,
    oldest: rows[0] ?? null,
    orders: rows.slice(0, 50),
  };
}
