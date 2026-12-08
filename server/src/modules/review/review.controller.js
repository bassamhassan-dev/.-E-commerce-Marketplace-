import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';

function meta(page, limit, total) {
  return { page, limit, total, pages: Math.ceil(total / limit) || 0 };
}
import { serializeAdminReview, serializeOwnReview } from './review.serializer.js';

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

/** The moderation desk's door. */
export function createAdminReviewController(service) {
  return {
    list: asyncHandler(async (req, res) => {
      const { items, total } = await service.listForAdmin({
        status: req.query.status,
        rating: req.query.rating,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(
        res,
        { reviews: items.map(serializeAdminReview) },
        { meta: meta(req.query.page, req.query.limit, total) },
      );
    }),

    moderate: asyncHandler(async (req, res) => {
      const review = await service.moderate({
        reviewId: req.params.id,
        actor: req.user,
        status: req.body.status,
        reason: req.body.reason,
      });

      return sendSuccess(res, { review: serializeAdminReview(review) });
    }),
  };
}
