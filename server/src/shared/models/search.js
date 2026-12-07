import mongoose from 'mongoose';

/**
 * A normalised copy of the words a buyer might type, plus their trigrams.
 *
 * It is derived, never authored: each model rebuilds it in a pre-save hook, so
 * it cannot drift from the name it came from. Storing it is what makes the
 * search cheap - the query compares one field against one normalised string
 * instead of re-normalising every document at request time.
 */
const NAME_PATHS = ['name', 'name.ar', 'name.en'];

/**
 * A name is written through save(), because that is what rebuilds the search
 * text. A findOneAndUpdate that renamed a document would leave the old text
 * behind and the document would silently stop being findable, so the write is
 * refused here instead of being discovered later as "some products never turn
 * up".
 */
export function guardSearchFields(schema) {
  schema.pre(['updateOne', 'updateMany', 'findOneAndUpdate'], function refuseNameUpdate(next) {
    const update = this.getUpdate() ?? {};
    const set = update.$set ?? update;
    const touchesName = NAME_PATHS.some((path) => Object.hasOwn(set, path));

    if (touchesName) {
      next(new Error('Change a name through save(), so the search text is rebuilt with it'));
      return;
    }

    next();
  });
}

export const searchSchema = new mongoose.Schema(
  {
    text: { type: String, default: '' },
    trigrams: { type: [String], default: [] },
  },
  { _id: false },
);
