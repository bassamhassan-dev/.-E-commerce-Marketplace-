import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
import { createSellerController } from './seller.controller.js';
import {
  applicationIdSchema,
  listApplicationsSchema,
  listStoresSchema,
  rejectApplicationSchema,
  requestInformationSchema,
  storeIdSchema,
  suspendStoreSchema,
} from './seller.validation.js';

/** Seller applications and the shops behind them. */
export function createSellerAdminRouter({ service }) {
  const router = Router();
  const controller = createSellerController(service);

  router.use(requireAuth);

  router.get(
    '/seller-applications',
    requirePermission(PERMISSIONS.SELLERS_READ),
    validate(listApplicationsSchema),
    controller.listApplications,
  );
  router.get(
    '/seller-applications/:id',
    requirePermission(PERMISSIONS.SELLERS_READ),
    validate(applicationIdSchema),
    controller.getApplication,
  );
  router.post(
    '/seller-applications/:id/approve',
    requirePermission(PERMISSIONS.SELLERS_WRITE),
    validate(applicationIdSchema),
    controller.approveApplication,
  );
  router.post(
    '/seller-applications/:id/reject',
    requirePermission(PERMISSIONS.SELLERS_WRITE),
    validate(rejectApplicationSchema),
    controller.rejectApplication,
  );
  router.post(
    '/seller-applications/:id/request-information',
    requirePermission(PERMISSIONS.SELLERS_WRITE),
    validate(requestInformationSchema),
    controller.requestInformation,
  );

  router.get(
    '/stores',
    requirePermission(PERMISSIONS.SELLERS_READ),
    validate(listStoresSchema),
    controller.listStores,
  );
  router.post(
    '/stores/:id/suspend',
    requirePermission(PERMISSIONS.SELLERS_WRITE),
    validate(suspendStoreSchema),
    controller.suspendStore,
  );
  router.post(
    '/stores/:id/reactivate',
    requirePermission(PERMISSIONS.SELLERS_WRITE),
    validate(storeIdSchema),
    controller.reactivateStoreAsAdmin,
  );

  return router;
}
