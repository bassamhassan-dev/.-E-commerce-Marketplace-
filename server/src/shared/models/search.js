import mongoose from 'mongoose';

/**
 * A normalised copy of the words a buyer might type, plus their trigrams.
 *
 * It is derived, never authored: each model rebuilds it in a pre-save hook, so
 * it cannot drift from the name it came from. Storing it is what makes the
 * search cheap - the query compares one field against one normalised string
 * instead of re-normalising every document at request time.
 */
export const searchSchema = new mongoose.Schema(
  {
    text: { type: String, default: '' },
    trigrams: { type: [String], default: [] },
  },
  { _id: false },
);
