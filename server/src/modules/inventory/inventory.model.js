import mongoose from 'mongoose';

export const INVENTORY_REASONS = Object.freeze([
  'initial',
  'manual_adjustment',
  'order',
  'order_cancelled',
  'return',
  'damaged',
]);

/**
 * Every change to a stock count, with the reason and who did it. Append-only:
 * the count on the variant is the current truth, this is how it got there.
 * Orders (S4) write `order` and `order_cancelled` entries here.
 */
const inventoryMovementSchema = new mongoose.Schema(
  {
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    sku: { type: String, required: true, uppercase: true, trim: true },
    delta: { type: Number, required: true },
    stockAfter: { type: Number, required: true, min: 0 },
    reason: { type: String, enum: INVENTORY_REASONS, required: true },
    note: { type: String, maxlength: 300 },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorRole: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

inventoryMovementSchema.index({ product: 1, createdAt: -1 });

function refuseChange() {
  throw new Error('inventoryMovements are append-only: they cannot be updated or deleted');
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
  inventoryMovementSchema.pre(operation, refuseChange);
}

export const InventoryMovement =
  mongoose.models.InventoryMovement ?? mongoose.model('InventoryMovement', inventoryMovementSchema);
