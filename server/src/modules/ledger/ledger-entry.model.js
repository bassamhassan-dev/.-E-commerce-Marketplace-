import mongoose from 'mongoose';

import { LEDGER_ACCOUNT_VALUES, LEDGER_ENTRY_TYPE_VALUES } from './ledger.accounts.js';
import { assertBalanced } from './ledger.rules.js';

const lineSchema = new mongoose.Schema(
  {
    account: { type: String, enum: LEDGER_ACCOUNT_VALUES, required: true },
    debit: { type: Number, min: 0, default: 0 },
    credit: { type: Number, min: 0, default: 0 },
  },
  { _id: false },
);

/**
 * Append-only double-entry. There is no update and no delete: a mistake is
 * corrected by a reversing entry that names the entry it reverses, so the
 * history stays the whole story (moneyRules in the brief).
 */
const ledgerEntrySchema = new mongoose.Schema(
  {
    type: { type: String, enum: LEDGER_ENTRY_TYPE_VALUES, required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', index: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', index: true },
    sellerOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'SellerOrder', index: true },
    lines: { type: [lineSchema], required: true },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, required: true, default: 'EGP' },
    memo: { type: String, maxlength: 300 },
    // The document this entry was posted from: a remittance, a commission
    // payment. It makes the double post impossible to miss.
    source: { type: mongoose.Schema.Types.ObjectId },
    reversalOf: { type: mongoose.Schema.Types.ObjectId, ref: 'LedgerEntry' },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorRole: { type: String },
    occurredAt: { type: Date, required: true, default: () => new Date() },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

ledgerEntrySchema.index({ seller: 1, createdAt: -1 });
ledgerEntrySchema.index({ reversalOf: 1 });
// One entry per document per type: posting the same collection twice is a bug,
// and the index is what stops it even if the caller forgets to check.
ledgerEntrySchema.index(
  { type: 1, source: 1 },
  {
    unique: true,
    partialFilterExpression: { source: { $exists: true }, type: { $ne: 'reversal' } },
  },
);

ledgerEntrySchema.pre('validate', function checkBalance(next) {
  try {
    assertBalanced(this.lines.map((line) => line.toObject?.() ?? line));
    next();
  } catch (error) {
    next(error);
  }
});

function refuseChange() {
  throw new Error('ledgerEntries are append-only: correct them with a reversing entry');
}

for (const operation of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
  'replaceOne',
]) {
  ledgerEntrySchema.pre(operation, refuseChange);
}

export const LedgerEntry =
  mongoose.models.LedgerEntry ?? mongoose.model('LedgerEntry', ledgerEntrySchema);
