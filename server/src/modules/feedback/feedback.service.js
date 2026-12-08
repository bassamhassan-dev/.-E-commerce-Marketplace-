import { AppError } from '../../shared/errors/app-error.js';
import { FEEDBACK_STATUS, Feedback } from './feedback.model.js';

/**
 * Site feedback is one row, written by whoever is on the page. Nothing about it
 * is derived from an order or a store: it is a message to the people running the
 * site, and the only thing that decides its address is whether the sender has an
 * account.
 */
export function createFeedbackService() {
  async function create({ user, input }) {
    const email = user?.email ?? input.email;

    if (!email) {
      throw new AppError('VALIDATION_ERROR', 'Leave an email address so we can answer you', {
        details: [{ field: 'email', message: 'An email address is required' }],
      });
    }

    return Feedback.create({
      user: user?.id ?? user?._id ?? undefined,
      email,
      // A signed-in sender is known by their account, whatever they typed.
      name: user?.name ?? input.name,
      type: input.type,
      message: input.message,
      page: input.page,
    });
  }

  /**
   * The desk's read. Newest first, because a message nobody has opened yet is
   * the one that matters, and the states are what the desk filters by.
   */
  async function listForAdmin({ status, type, page = 1, limit = 20 }) {
    const query = {};
    if (status) query.status = status;
    if (type) query.type = type;

    const [items, total] = await Promise.all([
      Feedback.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Feedback.countDocuments(query),
    ]);

    return { items, total };
  }

  /** Read, resolved or back to new. Who touched it and when are kept with it. */
  async function updateStatus({ feedbackId, actor, status, adminNote }) {
    const feedback = await Feedback.findById(feedbackId);
    if (!feedback) throw new AppError('NOT_FOUND', 'Message not found');

    feedback.status = status;
    if (adminNote !== undefined) feedback.adminNote = adminNote;

    if (status === FEEDBACK_STATUS.NEW) {
      feedback.handledBy = undefined;
      feedback.handledAt = undefined;
    } else {
      feedback.handledBy = actor?._id ?? actor?.id;
      feedback.handledAt = new Date();
    }

    await feedback.save();
    return feedback;
  }

  return { create, listForAdmin, updateStatus };
}
