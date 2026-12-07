import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createSiteSettingsAdminController } from './site-settings.controller.js';
import { saveSiteSettingsRequestSchema } from './site-settings.validation.js';

/** The site's copy: one row, read and replaced. There is nothing to delete. */
export function createSiteSettingsAdminRouter({ service }) {
  const router = Router();
  const controller = createSiteSettingsAdminController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/', controller.get);
  router.put('/', validate(saveSiteSettingsRequestSchema), controller.save);

  return router;
}
