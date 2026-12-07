import mongoose from 'mongoose';

/**
 * The marketplace is Arabic-first with English alongside, so the text fields a
 * visitor sees carry both. Arabic is required: it is the language the store is
 * sold in. English is optional and falls back to Arabic in the UI.
 */
export function localizedName({ maxlength = 120 } = {}) {
  return new mongoose.Schema(
    {
      ar: { type: String, required: true, trim: true, maxlength },
      en: { type: String, trim: true, maxlength },
    },
    { _id: false },
  );
}

export function localizedText({ maxlength = 5000 } = {}) {
  return new mongoose.Schema(
    {
      ar: { type: String, required: true, trim: true, maxlength },
      en: { type: String, trim: true, maxlength },
    },
    { _id: false },
  );
}
