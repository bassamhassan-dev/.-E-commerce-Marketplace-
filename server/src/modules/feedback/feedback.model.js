import mongoose from 'mongoose';

export const FEEDBACK_TYPE = Object.freeze({
  SUGGESTION: 'suggestion',
  COMPLAINT: 'complaint',
  BUG: 'bug',
  OTHER: 'other',
});

export const FEEDBACK_TYPE_VALUES = Object.freeze(Object.values(FEEDBACK_TYPE));

export const FEEDBACK_STATUS = Object.freeze({
  NEW: 'new',
  READ: 'read',
  RESOLVED: 'resolved',
});

export const FEEDBACK_STATUS_VALUES = Object.freeze(Object.values(FEEDBACK_STATUS));

export const MIN_FEEDBACK_MESSAGE = 10;
export const MAX_FEEDBACK_MESSAGE = 2000;

/**
 * Something the customer wants to tell the site itself - not the seller, not
 * about one order. A signed-in sender is tied to their account; a visitor can
 * still write, as long as they leave an address to answer.
 *
 * The admin surface that reads these comes later; the states and the note are
 * here so it can be built without a migration.
 */
const feedbackSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, trim: true, maxlength: 80 },
    type: { type: String, enum: FEEDBACK_TYPE_VALUES, required: true, default: FEEDBACK_TYPE.SUGGESTION },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: MIN_FEEDBACK_MESSAGE,
      maxlength: MAX_FEEDBACK_MESSAGE,
    },
    // Where they were when they wrote it: the page, not a full URL with a query
    // string, because that is what tells us which screen to look at.
    page: { type: String, trim: true, maxlength: 200 },
    status: {
      type: String,
      enum: FEEDBACK_STATUS_VALUES,
      required: true,
      default: FEEDBACK_STATUS.NEW,
      index: true,
    },
    adminNote: { type: String, maxlength: 1000 },
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    handledAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

feedbackSchema.index({ createdAt: -1 });
feedbackSchema.index({ status: 1, createdAt: -1 });

export const Feedback = mongoose.models.Feedback ?? mongoose.model('Feedback', feedbackSchema);
