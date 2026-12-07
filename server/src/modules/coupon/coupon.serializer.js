import { money } from '../../shared/money/index.js';

/** One coupon as the admin list and the buyer's checkout read it. */
export function serializeCoupon(coupon) {
  return {
    id: String(coupon._id),
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    minOrderTotal: money(coupon.minOrderTotal),
    startsAt: coupon.startsAt,
    expiresAt: coupon.expiresAt,
    usageLimit: coupon.usageLimit,
    perUserLimit: coupon.perUserLimit,
    active: coupon.active,
    usedCount: coupon.usedCount,
    createdAt: coupon.createdAt,
    updatedAt: coupon.updatedAt,
  };
}

/** The buyer only needs what the cart shows: the code and what it took off. */
export function serializeAppliedCoupon({ code, type, value, discountMinor }) {
  return { code, type, value, discount: money(discountMinor) };
}
