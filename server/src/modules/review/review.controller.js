import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeOwnReview } from './review.serializer.js';

export function createReviewController(service) {
  return {
    create: asyncHandler(async (req, res) => {
      const review = await service.create({ user: req.user, input: req.body });

      return sendSuccess(res, { review: serializeOwnReview(review) }, { status: 201 });
    }),

    update: asyncHandler(async (req, res) => {
      const review = await service.update({
        user: req.user,
        reviewId: req.params.id,
        input: req.body,
      });

      return sendSuccess(res, { review: serializeOwnReview(review) });
    }),
  };
}
