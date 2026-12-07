import { Router } from 'express';

import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createSellerRouter } from './modules/seller/seller.routes.js';
import { createSellerAdminRouter } from './modules/seller/seller.admin.routes.js';

/**
 * Everything under the API prefix lives here.
 * Modules are mounted one line each, so the surface stays readable.
 */
export function createRoutes({ rateLimiters, services }) {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ data: { name: 'marketplace-api', status: 'ok' } });
  });

  router.use('/auth', createAuthRouter({ service: services.auth, rateLimiters }));
  router.use('/seller', createSellerRouter({ service: services.seller }));
  router.use('/admin', createSellerAdminRouter({ service: services.seller }));

  return router;
}
