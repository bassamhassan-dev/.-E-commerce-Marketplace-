import mongoose from 'mongoose';

import { APPLICATION_STATUS, APPLICATION_STATUS_VALUES } from './seller.states.js';

const payoutSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['wallet', 'bank'], required: true },
    accountName: { type: String, required: true, trim: true, maxlength: 80 },
    // Holds the encrypted envelope (v1.<iv>.<tag>.<ciphertext>), never the
    // number itself, so the length here is the envelope's, not the account's.
    accountNumber: { type: String, required: true, trim: true, maxlength: 512 },
  },
  { _id: false },
);

/**
 * One application per account. The admin decision and its reason stay on the
 * document, and every decision is also written to the audit log.
 */
const sellerProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    storeName: { type: String, required: true, trim: true, maxlength: 60 },
    storeSlug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    storeDescription: { type: String, required: true, trim: true, maxlength: 1000 },
    phone: { type: String, required: true, trim: true },
    payoutMethod: { type: payoutSchema, required: true },
    termsAcceptedAt: { type: Date, required: true },
    status: {
      type: String,
      enum: APPLICATION_STATUS_VALUES,
      required: true,
      default: APPLICATION_STATUS.PENDING,
      index: true,
    },
    submittedAt: { type: Date, required: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    decisionReason: { type: String, maxlength: 500 },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store' },
  },
  { timestamps: true, versionKey: false },
);

export const SellerProfile =
  mongoose.models.SellerProfile ?? mongoose.model('SellerProfile', sellerProfileSchema);
