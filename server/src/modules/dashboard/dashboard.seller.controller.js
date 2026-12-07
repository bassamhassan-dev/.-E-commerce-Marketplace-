import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeSellerDashboard } from './dashboard.serializer.js';

export function createDashboardSellerController(service) {
  return {
    /** The shop's morning: the shape of the last weeks, and what waits on the owner. */
    overview: asyncHandler(async (req, res) => {
      const report = await service.overview({
        user: req.user,
        store: req.store,
        days: req.query.days,
      });

      return sendSuccess(res, { dashboard: serializeSellerDashboard(report) });
    }),
  };
}
