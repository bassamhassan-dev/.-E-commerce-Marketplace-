import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';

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
