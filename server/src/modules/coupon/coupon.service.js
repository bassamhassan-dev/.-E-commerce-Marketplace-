import { AppError } from '../../shared/errors/app-error.js';
import { COUPON_TYPE, Coupon, CouponRedemption } from './coupon.model.js';

/**
 * The discount a coupon gives on a subtotal, never more than the subtotal.
 *
 * A percentage rounds down, so the shop never gives away a piaster it did not
 * mean to, and a fixed amount is capped at the order it is applied to.
 */
export function discountFor(coupon, subtotalMinor) {
  if (coupon.type === COUPON_TYPE.PERCENTAGE) {
    return Math.min(subtotalMinor, Math.floor((subtotalMinor * coupon.value) / 100));
  }

  return Math.min(subtotalMinor, coupon.value);
}

export function createCouponService({ logger }) {
  const find = async (id) => {
    const coupon = await Coupon.findById(id);
    if (!coupon) throw new AppError('COUPON_NOT_FOUND');

    return coupon;
  };

  return {
    async create(input, actor) {
      const taken = await Coupon.exists({ code: input.code.toUpperCase() });
      if (taken) throw new AppError('COUPON_CODE_TAKEN');

      const coupon = await Coupon.create({ ...input, createdBy: actor?.id ?? null });

      logger.info({ code: coupon.code }, 'coupon created');

      return coupon;
    },

    async update(id, patch) {
      const coupon = await find(id);

      if (patch.code && patch.code.toUpperCase() !== coupon.code) {
        const taken = await Coupon.exists({ code: patch.code.toUpperCase(), _id: { $ne: coupon._id } });
        if (taken) throw new AppError('COUPON_CODE_TAKEN');
      }

      const next = { ...coupon.toObject(), ...patch };
      if (next.expiresAt <= next.startsAt) throw new AppError('COUPON_RULES');
      if (next.type === COUPON_TYPE.PERCENTAGE && (next.value < 1 || next.value > 100)) {
        throw new AppError('COUPON_RULES');
      }
      if (next.type === COUPON_TYPE.FIXED && next.minOrderTotal < next.value) {
        throw new AppError('COUPON_RULES');
      }

      Object.assign(coupon, patch);
      await coupon.save();

      return coupon;
    },

    async setActive(id, active) {
      const coupon = await find(id);
      coupon.active = active;
      await coupon.save();

      return coupon;
    },

    async list({ page, limit, active }) {
      const filter = active === undefined ? {} : { active: active === 'true' };
      const [rows, total] = await Promise.all([
        Coupon.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        Coupon.countDocuments(filter),
      ]);

      return { rows, total, page, limit };
    },

    /**
     * Checks a code against an order total and this buyer, without spending it.
     * Every refusal is its own code so the checkout can say which one it is.
     */
    async quote({ code, userId, subtotalMinor, now = new Date() }) {
      const coupon = await Coupon.findOne({ code: code.trim().toUpperCase() });
      if (!coupon) throw new AppError('COUPON_INVALID');
      if (!coupon.active) throw new AppError('COUPON_INACTIVE');
      if (now < coupon.startsAt) throw new AppError('COUPON_NOT_STARTED');
      if (now > coupon.expiresAt) throw new AppError('COUPON_EXPIRED');
      if (subtotalMinor < coupon.minOrderTotal) throw new AppError('COUPON_MIN_ORDER');
      if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
        throw new AppError('COUPON_USED_UP');
      }

      if (userId) {
        const used = await CouponRedemption.countDocuments({ coupon: coupon._id, user: userId });
        if (used >= coupon.perUserLimit) throw new AppError('COUPON_USER_LIMIT');
      }

      return { coupon, discountMinor: discountFor(coupon, subtotalMinor) };
    },

    /**
     * Spends one use. The counter is conditional on the cap, so two orders
     * paying at the same moment cannot both take the last one.
     */
    async commit({ coupon, userId, orderId, amountMinor, session }) {
      const spent = await Coupon.updateOne(
        {
          _id: coupon._id,
          $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }],
        },
        { $inc: { usedCount: 1 } },
        { session },
      );

      if (spent.modifiedCount === 0) throw new AppError('COUPON_USED_UP');

      await CouponRedemption.create(
        [
          {
            coupon: coupon._id,
            code: coupon.code,
            user: userId,
            order: orderId,
            amountMinor,
          },
        ],
        { session },
      );
    },
  };
}
