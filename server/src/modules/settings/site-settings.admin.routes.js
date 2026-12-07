import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/permissions.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
import { createSiteSettingsAdminController } from './site-settings.controller.js';
import { saveSiteSettingsRequestSchema } from './site-settings.validation.js';

/** The site's copy: one row, read and replaced. There is nothing to delete. */
export function createSiteSettingsAdminRouter({ service }) {
  const router = Router();
  const controller = createSiteSettingsAdminController(service);

  router.use(requireAuth);

  router.get('/', requirePermission(PERMISSIONS.SITE_READ), controller.get);
  router.put(
    '/',
    requirePermission(PERMISSIONS.SITE_WRITE),
    validate(saveSiteSettingsRequestSchema),
    controller.save,
  );

  return router;
}
