import mongoose from 'mongoose';

/**
 * The seller pays the platform's commission by a separate transfer, and the
 * admin records it with the proof (OPEN-01: the platform never holds the
 * buyer's money, so the commission is settled afterwards, in its own transfer).
 *
 * The payment is recorded against the seller, not against one order: one
 * transfer usually covers several orders, and the balance is what matters.
 */
const commissionPaymentSchema = new mongoose.Schema(
  {
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    reference: { type: String, required: true, trim: true, maxlength: 120 },
    paidAt: { type: Date, required: true },
    note: { type: String, maxlength: 300 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

export const CommissionPayment =
  mongoose.models.CommissionPayment ?? mongoose.model('CommissionPayment', commissionPaymentSchema);
