import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import {
  serializeBrandWindowAdmin,
  serializeDealBlockAdmin,
  serializePromoAdmin,
} from './merch.serializer.js';

/** A shelf, with the answer to "would this actually show anything?" beside it. */
function blockRow({ block, resolution }) {
  return { ...serializeDealBlockAdmin(block), resolution };
}

/**
 * The admin's side of the same data the storefront reads. Everything here
 * returns the row as stored, window and switch included: an admin who cannot
 * see a switched-off card cannot switch it back on.
 */
export function createMerchAdminController(service) {
  return {
    listPromos: asyncHandler(async (_req, res) => {
      const promos = await service.listPromos();

      return sendSuccess(res, { promos: promos.map(serializePromoAdmin) });
    }),

    createPromo: asyncHandler(async (req, res) => {
      const promo = await service.createPromo({ admin: req.user, data: req.body });

      return sendSuccess(res, { promo: serializePromoAdmin(promo) }, { status: 201 });
    }),

    updatePromo: asyncHandler(async (req, res) => {
      const promo = await service.updatePromo({
        admin: req.user,
        promoId: req.params.id,
        data: req.body,
      });

      return sendSuccess(res, { promo: serializePromoAdmin(promo) });
    }),

    togglePromo: asyncHandler(async (req, res) => {
      const promo = await service.setPromoActive({
        admin: req.user,
        promoId: req.params.id,
        isActive: req.body.isActive,
      });

      return sendSuccess(res, { promo: serializePromoAdmin(promo) });
    }),

    reorderPromos: asyncHandler(async (req, res) => {
      const promos = await service.reorderPromos({ admin: req.user, ids: req.body.ids });

      return sendSuccess(res, { promos: promos.map(serializePromoAdmin) });
    }),

    listBlocks: asyncHandler(async (_req, res) => {
      const rows = await service.listDealBlocks();

      return sendSuccess(res, { blocks: rows.map(blockRow) });
    }),

    previewBlock: asyncHandler(async (req, res) => {
      const resolution = await service.previewDealBlock({ data: req.body });

      return sendSuccess(res, { resolution });
    }),

    createBlock: asyncHandler(async (req, res) => {
      const row = await service.createDealBlock({ admin: req.user, data: req.body });

      return sendSuccess(res, { block: blockRow(row) }, { status: 201 });
    }),

    updateBlock: asyncHandler(async (req, res) => {
      const row = await service.updateDealBlock({
        admin: req.user,
        blockId: req.params.id,
        data: req.body,
      });

      return sendSuccess(res, { block: blockRow(row) });
    }),

    toggleBlock: asyncHandler(async (req, res) => {
      const row = await service.setDealBlockActive({
        admin: req.user,
        blockId: req.params.id,
        isActive: req.body.isActive,
      });

      return sendSuccess(res, { block: blockRow(row) });
    }),

    reorderBlocks: asyncHandler(async (req, res) => {
      const rows = await service.reorderDealBlocks({ admin: req.user, ids: req.body.ids });

      return sendSuccess(res, { blocks: rows.map(blockRow) });
    }),

    readWindow: asyncHandler(async (_req, res) => {
      const row = await service.brandWindow();

      return sendSuccess(res, { window: serializeBrandWindowAdmin(row) });
    }),

    saveWindow: asyncHandler(async (req, res) => {
      const row = await service.saveBrandWindow({ admin: req.user, data: req.body });

      return sendSuccess(res, { window: serializeBrandWindowAdmin(row) });
    }),

    promoImageSignature: asyncHandler(async (_req, res) => {
      return sendSuccess(res, { upload: service.signPromoImage() });
    }),
  };
}
