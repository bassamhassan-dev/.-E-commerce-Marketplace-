import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeFeedback } from './feedback.serializer.js';

function meta(page, limit, total) {
  return { page, limit, total, pages: Math.ceil(total / limit) || 0 };
}

export function createFeedbackController(service) {
  return {
    create: asyncHandler(async (req, res) => {
      const feedback = await service.create({ user: req.user, input: req.body });

      // The answer is an acknowledgement, not the row: the sender does not need
      // the internal record, only to know it arrived.
      return sendSuccess(res, { received: true, id: String(feedback._id) }, { status: 201 });
    }),
  };
}

/** The desk's own door: the list, and moving one message through its states. */
export function createAdminFeedbackController(service) {
  return {
    list: asyncHandler(async (req, res) => {
      const { items, total } = await service.listForAdmin({
        status: req.query.status,
        type: req.query.type,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(
        res,
        { messages: items.map(serializeFeedback) },
        { meta: meta(req.query.page, req.query.limit, total) },
      );
    }),

    update: asyncHandler(async (req, res) => {
      const feedback = await service.updateStatus({
        feedbackId: req.params.id,
        actor: req.user,
        status: req.body.status,
        adminNote: req.body.adminNote,
      });

      return sendSuccess(res, { message: serializeFeedback(feedback) });
    }),
  };
}
