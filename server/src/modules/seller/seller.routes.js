import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createSellerController } from './seller.controller.js';
import {
  submitApplicationSchema,
  updateApplicationSchema,
  updateShippingCompaniesSchema,
  updateShippingSchema,
  updateStoreSchema,
} from './seller.validation.js';

export function createSellerRouter({ service }) {
  const router = Router();
  const controller = createSellerController(service);

  router.use(requireAuth, requireRole(ROLES.SELLER));

  router.post('/application', validate(submitApplicationSchema), controller.submitApplication);
  router.get('/application', controller.getMyApplication);
  router.patch('/application', validate(updateApplicationSchema), controller.updateApplication);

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
