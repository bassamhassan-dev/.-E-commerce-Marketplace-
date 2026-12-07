import { Router } from 'express';

import { createSiteSettingsController } from './site-settings.controller.js';

/** Public: the storefront's copy. No auth, no cache beyond the shared defaults. */
export function createSiteSettingsRouter({ service }) {
  const router = Router();
  const controller = createSiteSettingsController(service);

  router.get('/', controller.getPublic);

  return router;
}
