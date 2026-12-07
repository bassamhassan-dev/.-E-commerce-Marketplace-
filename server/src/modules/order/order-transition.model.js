import mongoose from 'mongoose';

/**
 * One row per state change, with who did it and why. Append-only at the model
 * level: the history of an order is not editable, and a correction is another
 * row.
 */
const orderTransitionSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    sellerOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SellerOrder',
      required: true,
      index: true,
    },
    from: { type: String, required: true },
    to: { type: String, required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorRole: { type: String, required: true },
    reason: { type: String, maxlength: 300 },
    metadata: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

orderTransitionSchema.index({ sellerOrder: 1, createdAt: 1 });

function refuseChange() {
  throw new Error('orderTransitions are append-only: they cannot be updated or deleted');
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
  orderTransitionSchema.pre(operation, refuseChange);
}

export const OrderTransition =
  mongoose.models.OrderTransition ?? mongoose.model('OrderTransition', orderTransitionSchema);
