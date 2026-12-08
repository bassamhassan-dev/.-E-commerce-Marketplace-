import mongoose from 'mongoose';

/**
 * One vector per product, kept beside the catalogue rather than inside it.
 *
 * The hash is of the text the vector was made from, so editing a name or a
 * description retires the vector on the next search without anyone remembering
 * to clear it, and a catalogue that has not changed is never embedded twice.
 */
const productVectorSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, unique: true },
    hash: { type: String, required: true },
    model: { type: String, required: true },
    vector: { type: [Number], required: true },
  },
  { timestamps: true, versionKey: false },
);

export const ProductVector =
  mongoose.models.ProductVector ?? mongoose.model('ProductVector', productVectorSchema);
