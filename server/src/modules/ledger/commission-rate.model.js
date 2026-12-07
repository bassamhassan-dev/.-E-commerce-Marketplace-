import mongoose from 'mongoose';

/**
 * A commission rate per seller, with the date it starts. History is never
 * edited: a new rate is a new row, and the rate in force at checkout is the
 * latest row whose effectiveFrom is not in the future. The order keeps a copy,
 * so changing a rate never rewrites an order that was already placed.
 */
const commissionRateSchema = new mongoose.Schema(
  {
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    rateBps: { type: Number, required: true, min: 0, max: 10_000 },
    effectiveFrom: { type: Date, required: true },
    note: { type: String, maxlength: 300 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

commissionRateSchema.index({ seller: 1, effectiveFrom: -1 }, { unique: true });

export const CommissionRate =
  mongoose.models.CommissionRate ?? mongoose.model('CommissionRate', commissionRateSchema);
