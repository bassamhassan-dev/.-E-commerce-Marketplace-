import mongoose from 'mongoose';

import { localizedName } from '../../shared/models/localized.js';

export const PROMO_PLACEMENT = Object.freeze({ RAIL: 'rail', MERCH: 'merch' });
export const PROMO_PLACEMENT_VALUES = Object.freeze(Object.values(PROMO_PLACEMENT));

/**
 * The palette the storefront knows how to paint. An admin picks a name from
 * this list, never a hex: a promo card sits on top of a photograph and has to
 * keep the Dokkan contrast in both themes, which a free colour field cannot
 * promise.
 */
export const PROMO_TONE = Object.freeze({
  INK: 'ink',
  INK2: 'ink2',
  GOLD: 'gold',
  PAPER: 'paper',
  LINK: 'link',
});
export const PROMO_TONE_VALUES = Object.freeze(Object.values(PROMO_TONE));

export const PROMO_TARGET_KIND = Object.freeze({
  CATEGORY: 'category',
  SEARCH: 'search',
  URL: 'url',
});
export const PROMO_TARGET_KIND_VALUES = Object.freeze(Object.values(PROMO_TARGET_KIND));

/**
 * A link an admin types is the one field that becomes an href on the storefront,
 * so it is checked here as well as in the request validation: only https
 * survives, whichever door it came through.
 */
export function isHttpsUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return false;

  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

const promoImageSchema = new mongoose.Schema(
  {
    publicId: { type: String, trim: true },
    url: { type: String, required: true, trim: true, maxlength: 500 },
    width: { type: Number, min: 1 },
    height: { type: Number, min: 1 },
    alt: { type: String, trim: true, maxlength: 160 },
  },
  { _id: false },
);

/** Where a card sends the visitor: a category, a search, or a page of our own. */
const promoTargetSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: PROMO_TARGET_KIND_VALUES, required: true },
    slug: { type: String, trim: true, maxlength: 60 },
    q: { type: String, trim: true, maxlength: 80 },
    href: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false },
);

promoTargetSchema.path('href').validate({
  validator(value) {
    if (!value) return true;
    return isHttpsUrl(value);
  },
  message: 'A promo link must be an https:// address',
});

/**
 * A promo card is the admin's, not the code's: an image, a line of copy, a
 * place to send the visitor, and a switch. `placement` says which slot on the
 * storefront it fills, so the same collection feeds the rail and the
 * merchandising section without either one owning a written list.
 */
const promoObjectSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]+$/, 'A promo key uses lowercase letters, numbers and dashes'],
    },
    placement: { type: String, enum: PROMO_PLACEMENT_VALUES, required: true, index: true },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    // No dates means always on. The window is enforced when reading, so an
    // expired card disappears without anyone touching the storefront code.
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    tone: { type: String, enum: PROMO_TONE_VALUES, default: PROMO_TONE.INK, required: true },
    image: { type: promoImageSchema, required: true },
    kicker: { type: localizedName({ maxlength: 40 }), required: true },
    title: { type: localizedName({ maxlength: 80 }), required: true },
    sub: { type: localizedName({ maxlength: 140 }), default: null },
    offer: {
      type: new mongoose.Schema(
        {
          label: { type: localizedName({ maxlength: 30 }), required: true },
          value: { type: localizedName({ maxlength: 30 }), required: true },
        },
        { _id: false },
      ),
      default: null,
    },
    target: { type: promoTargetSchema, default: null },
  },
  { timestamps: true, versionKey: false },
);

promoObjectSchema.index({ placement: 1, isActive: 1, order: 1 });

promoObjectSchema.path('target').validate({
  validator(target) {
    if (!target) return true;
    if (target.kind === PROMO_TARGET_KIND.CATEGORY) return Boolean(target.slug);
    if (target.kind === PROMO_TARGET_KIND.SEARCH) return Boolean(target.q);
    if (target.kind === PROMO_TARGET_KIND.URL) return isHttpsUrl(target.href);

    return false;
  },
  message: 'A promo target needs a category slug, a search phrase, or an https address',
});

promoObjectSchema.path('endsAt').validate({
  validator(value) {
    if (!value || !this.startsAt) return true;

    return value > this.startsAt;
  },
  message: 'A promo cannot end before it starts',
});

export const Promo = mongoose.models.Promo ?? mongoose.model('Promo', promoObjectSchema);
