import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import {
  serializeSiteSettings,
  serializeSiteSettingsAdmin,
} from './site-settings.serializer.js';

/** What the storefront asks for on every page: the admin's copy, or nothing. */
export function createSiteSettingsController(service) {
  return {
    getPublic: asyncHandler(async (_req, res) => {
      const row = await service.get();

      return sendSuccess(res, { settings: serializeSiteSettings(row) });
    }),
  };
}

export function createSiteSettingsAdminController(service) {
  return {
    get: asyncHandler(async (_req, res) => {
      const row = await service.get();

      return sendSuccess(res, { settings: serializeSiteSettingsAdmin(row) });
    }),

    save: asyncHandler(async (req, res) => {
      const row = await service.save({ admin: req.user, data: req.body });

      return sendSuccess(res, { settings: serializeSiteSettingsAdmin(row) });
    }),
  };
}
