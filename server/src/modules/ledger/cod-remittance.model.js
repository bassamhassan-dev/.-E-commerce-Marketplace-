import mongoose from 'mongoose';

export const REMITTANCE_STATUS = Object.freeze({
  RECORDED: 'recorded',
  RECONCILED: 'reconciled',
  DISPUTED: 'disputed',
});

export const REMITTANCE_STATUS_VALUES = Object.freeze(Object.values(REMITTANCE_STATUS));

/**
 * The courier transfers the collected cash to the seller, and the seller tells
 * the platform it happened: amount, date, and the reference on the transfer.
 * The admin is the one who matches it against the collection (codFlow in the
 * brief), and a difference is a dispute, not a silent adjustment.
 */
const codRemittanceSchema = new mongoose.Schema(
  {
    sellerOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SellerOrder',
      required: true,
      unique: true,
    },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    collectedAmount: { type: Number, required: true, min: 1 },
    reference: { type: String, required: true, trim: true, maxlength: 120 },
    remittedAt: { type: Date, required: true },
    status: {
      type: String,
      enum: REMITTANCE_STATUS_VALUES,
      required: true,
      default: REMITTANCE_STATUS.RECORDED,
      index: true,
    },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNote: { type: String, maxlength: 300 },
  },
  { timestamps: true, versionKey: false },
);

export const CodRemittance =
  mongoose.models.CodRemittance ?? mongoose.model('CodRemittance', codRemittanceSchema);
