import mongoose from 'mongoose';

export const COUPON_TYPE = Object.freeze({ PERCENTAGE: 'percentage', FIXED: 'fixed' });
export const COUPON_TYPE_VALUES = Object.freeze(Object.values(COUPON_TYPE));

/**
 * One discount code the shop hands out.
 *
 * The code is stored uppercase so `save10` and `SAVE10` are the same coupon:
 * a buyer types it however they type it. `usedCount` is the shop-wide tally;
 * who used it is in CouponRedemption, one row per order, because the per-user
 * limit has to survive an order being cancelled and placed again.
 */
const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    type: { type: String, enum: COUPON_TYPE_VALUES, required: true },
    // A percentage is 1..100; a fixed discount is piasters, like every amount.
    value: { type: Number, required: true, min: 1 },
    minOrderTotal: { type: Number, default: 0, min: 0 },
    startsAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    // null means "no shop-wide cap", which is a real choice and not a zero.
    usageLimit: { type: Number, default: null, min: 1 },
    perUserLimit: { type: Number, default: 1, min: 1 },
    active: { type: Boolean, default: true },
    usedCount: { type: Number, default: 0, min: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

couponSchema.index({ active: 1, startsAt: 1, expiresAt: 1 });

export const Coupon = mongoose.models.Coupon ?? mongoose.model('Coupon', couponSchema);

const redemptionSchema = new mongoose.Schema(
  {
    coupon: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', required: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    amountMinor: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

redemptionSchema.index({ coupon: 1, user: 1 });
redemptionSchema.index({ order: 1 }, { unique: true });

export const CouponRedemption =
  mongoose.models.CouponRedemption ?? mongoose.model('CouponRedemption', redemptionSchema);
