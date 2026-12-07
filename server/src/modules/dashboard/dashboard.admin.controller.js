import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeAdminDashboard } from './dashboard.serializer.js';

export function createDashboardAdminController(service) {
  return {
    /**
     * The whole home screen in one request. A dashboard that fills in as six
     * separate answers arrive is a worse dashboard than one that appears once,
     * and it makes every number on it disagree for a moment with its neighbour.
     */
    overview: asyncHandler(async (req, res) => {
      const report = await service.overview({ days: req.query.days });

      return sendSuccess(res, { dashboard: serializeAdminDashboard(report) });
    }),
  };
}
