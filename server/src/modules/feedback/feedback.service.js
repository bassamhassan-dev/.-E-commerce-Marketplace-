import { AppError } from '../../shared/errors/app-error.js';
import { Feedback } from './feedback.model.js';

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

  return { create };
}
