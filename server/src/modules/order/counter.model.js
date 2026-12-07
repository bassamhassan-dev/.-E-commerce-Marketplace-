import mongoose from 'mongoose';

/**
 * A readable order number ("MP-000123") instead of a random string, because a
 * human will read this number on the phone. The counter is incremented inside
 * the checkout transaction, so two checkouts can never share a number.
 */
const counterSchema = new mongoose.Schema(
  { _id: { type: String, required: true }, value: { type: Number, required: true, default: 0 } },
  { versionKey: false },
);

export const Counter = mongoose.models.Counter ?? mongoose.model('Counter', counterSchema);
