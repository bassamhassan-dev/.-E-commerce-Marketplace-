import { Router } from 'express';

import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createCategoryAdminRouter } from './modules/category/category.admin.routes.js';
import { createCategoryRouter } from './modules/category/category.routes.js';
import { createProductAdminRouter } from './modules/product/product.admin.routes.js';
import { createProductPublicRouter } from './modules/product/product.public.routes.js';
import { createProductRouter } from './modules/product/product.routes.js';
import { createSellerAdminRouter } from './modules/seller/seller.admin.routes.js';
import { createSellerRouter } from './modules/seller/seller.routes.js';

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
  router.use('/categories', createCategoryRouter({ service: services.category }));
  router.use('/products', createProductPublicRouter({ service: services.product }));

  router.use('/seller', createSellerRouter({ service: services.seller }));
  router.use('/seller/products', createProductRouter({ service: services.product }));

  router.use('/admin', createSellerAdminRouter({ service: services.seller }));
  router.use('/admin/categories', createCategoryAdminRouter({ service: services.category }));
  router.use('/admin/products', createProductAdminRouter({ service: services.product }));

  return router;
}
