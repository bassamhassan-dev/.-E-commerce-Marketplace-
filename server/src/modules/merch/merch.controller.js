import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeDealSection, serializePromo } from './merch.serializer.js';

export function createMerchController(service) {
  return {
    promos: asyncHandler(async (req, res) => {
      const rows = await service.promos({ placement: req.query.placement });

      return sendSuccess(res, rows.map(serializePromo));
    }),

    sections: asyncHandler(async (_req, res) => {
      const resolved = await service.sections({});

      return sendSuccess(res, resolved.map(serializeDealSection));
    }),
  };
}
