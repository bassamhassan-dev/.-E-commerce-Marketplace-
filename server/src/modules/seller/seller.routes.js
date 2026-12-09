import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createSellerController } from './seller.controller.js';
import { requireStore } from './store.middleware.js';
import {
  submitApplicationSchema,
  updatePayoutSchema,
  updateApplicationSchema,
  updateShippingCompaniesSchema,
  updateShippingSchema,
  updateStoreSchema,
} from './seller.validation.js';

export function createSellerRouter({ service, rateLimiters }) {
  const router = Router();
  const controller = createSellerController(service);

  router.use(requireAuth, requireRole(ROLES.SELLER));

  router.post('/application', validate(submitApplicationSchema), controller.submitApplication);
  router.get('/application', controller.getMyApplication);
  router.patch('/application', validate(updateApplicationSchema), controller.updateApplication);

  // Where the money goes. Its own write, with the password check behind the same
  // limiter as login: a payout account is what a taken-over session goes after.
  router.patch(
    '/payout',
    rateLimiters.auth,
    rateLimiters.authIp,
    validate(updatePayoutSchema),
    controller.changePayout,
  );

  // The panel's home. A seller with no store has nothing to count, so the
  // route asks for one instead of answering a wall of zeros.
  router.get('/overview', requireStore(), controller.overview);

  router.get('/store', controller.getStore);
  router.patch('/store', validate(updateStoreSchema), controller.updateStore);
  router.patch('/store/shipping', validate(updateShippingSchema), controller.updateShipping);
  router.put(
    '/store/shipping-companies',
    validate(updateShippingCompaniesSchema),
    controller.updateShippingCompanies,
  );
  router.post('/store/deactivate', controller.deactivateStore);
  router.post('/store/reactivate', controller.reactivateStore);

  return router;
}
