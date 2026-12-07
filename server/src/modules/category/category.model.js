import mongoose from 'mongoose';

import { localizedName } from '../../shared/models/localized.js';
import { guardSearchFields, searchSchema } from '../../shared/models/search.js';
import { buildSearchDoc } from '../../shared/text/search-text.js';

/** Three levels is what a marketplace catalog needs: قسم ← نوع ← مقاس/خامة. */
export const MAX_CATEGORY_DEPTH = 2;

/**
 * The tree is stored flat with a materialized path (`ancestors`), so "everything
 * under this category" is one indexed query instead of a recursive walk.
 */
const categorySchema = new mongoose.Schema(
  {
    name: { type: localizedName({ maxlength: 80 }), required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    ancestors: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'Category',
      default: [],
      index: true,
    },
    depth: { type: Number, required: true, min: 0, max: MAX_CATEGORY_DEPTH },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

categorySchema.add({ search: { type: searchSchema, default: () => ({}) } });

categorySchema.index({ parent: 1, sortOrder: 1 });
categorySchema.index({ 'search.text': 1 });
categorySchema.index({ 'search.trigrams': 1 });

categorySchema.pre('save', function refreshSearch() {
  this.search = buildSearchDoc([this.name, this.slug]);
});

guardSearchFields(categorySchema);

export const Category = mongoose.models.Category ?? mongoose.model('Category', categorySchema);
