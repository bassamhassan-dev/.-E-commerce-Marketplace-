import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import {
  serializeBrandWindow,
  serializeDealProduct,
  serializeDealSection,
  serializePromo,
} from './merch.serializer.js';

export function createMerchController(service) {
  return {
    promos: asyncHandler(async (req, res) => {
      const rows = await service.promos({ placement: req.query.placement });

      return sendSuccess(res, rows.map(serializePromo));
    }),

    window: asyncHandler(async (_req, res) => {
      const row = await service.brandWindow();

      return sendSuccess(res, serializeBrandWindow(row));
    }),

    street: asyncHandler(async (_req, res) => {
      const row = await service.street();

      return sendSuccess(res, row.doors);
    }),

    strip: asyncHandler(async (_req, res) => {
      const row = await service.strip();

      return sendSuccess(res, {
        products: row.products.map(serializeDealProduct).filter(Boolean),
        counts: row.counts,
      });
    }),

    sections: asyncHandler(async (_req, res) => {
      const resolved = await service.sections({});

      return sendSuccess(res, resolved.map(serializeDealSection));
    }),
  };
}
