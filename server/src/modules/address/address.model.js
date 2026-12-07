import mongoose from 'mongoose';

/**
 * A saved delivery address. The governorate is stored as the slug from the
 * fixed list, because shipping is priced by slug: two people spelling
 * "الإسكندرية" differently must still land on the same rate.
 */
const addressSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, trim: true, maxlength: 30 },
    recipientName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    governorate: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    street: { type: String, required: true, trim: true, maxlength: 200 },
    building: { type: String, trim: true, maxlength: 40 },
    floor: { type: String, trim: true, maxlength: 20 },
    apartment: { type: String, trim: true, maxlength: 20 },
    notes: { type: String, trim: true, maxlength: 300 },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

addressSchema.index({ customer: 1, createdAt: -1 });

export const Address = mongoose.models.Address ?? mongoose.model('Address', addressSchema);

export const MAX_ADDRESSES_PER_CUSTOMER = 15;
