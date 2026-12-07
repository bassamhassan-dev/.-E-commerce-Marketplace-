import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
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

export function createSellerAdminRouter({ service }) {
  const router = Router();
  const controller = createSellerController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/seller-applications', validate(listApplicationsSchema), controller.listApplications);
  router.get('/seller-applications/:id', validate(applicationIdSchema), controller.getApplication);
  router.post(
    '/seller-applications/:id/approve',
    validate(applicationIdSchema),
    controller.approveApplication,
  );
  router.post(
    '/seller-applications/:id/reject',
    validate(rejectApplicationSchema),
    controller.rejectApplication,
  );
  router.post(
    '/seller-applications/:id/request-information',
    validate(requestInformationSchema),
    controller.requestInformation,
  );

  router.get('/stores', validate(listStoresSchema), controller.listStores);
  router.post('/stores/:id/suspend', validate(suspendStoreSchema), controller.suspendStore);
  router.post('/stores/:id/reactivate', validate(storeIdSchema), controller.reactivateStoreAsAdmin);

  return router;
}
