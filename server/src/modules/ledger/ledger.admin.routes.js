import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
import { createLedgerAdminController } from './ledger.admin.controller.js';
import {
  commissionRateParamsSchema,
  listLedgerSchema,
  reconciliationSchema,
  recordCommissionPaymentSchema,
  reverseEntrySchema,
  reviewRemittanceSchema,
  setCommissionRateSchema,
} from './ledger.validation.js';

/**
 * The money desk: rates, the ledger itself, remittance review and commission
 * payments. Every route here needs a finance permission, so a support role
 * added later reads orders without ever seeing the ledger.
 */
export function createLedgerAdminRouter({ service }) {
  const router = Router();
  const controller = createLedgerAdminController(service);

  router.use(requireAuth);

  router.post(
    '/commission-rates',
    requirePermission(PERMISSIONS.FINANCE_WRITE),
    validate(setCommissionRateSchema),
    controller.setRate,
  );
  router.get(
    '/commission-rates/:sellerId',
    requirePermission(PERMISSIONS.FINANCE_READ),
    validate(commissionRateParamsSchema),
    controller.listRates,
  );
  router.post(
    '/commission-payments',
    requirePermission(PERMISSIONS.FINANCE_WRITE),
    validate(recordCommissionPaymentSchema),
    controller.recordCommissionPayment,
  );

  router.get('/dues', requirePermission(PERMISSIONS.FINANCE_READ), controller.dues);
  router.get('/ledger/summary', requirePermission(PERMISSIONS.FINANCE_READ), controller.summary);
  router.get(
    '/ledger/reconciliation',
    requirePermission(PERMISSIONS.FINANCE_READ),
    validate(reconciliationSchema),
    controller.reconciliation,
  );
  router.get(
    '/ledger',
    requirePermission(PERMISSIONS.FINANCE_READ),
    validate(listLedgerSchema),
    controller.list,
  );
  router.post(
    '/ledger/:id/reverse',
    requirePermission(PERMISSIONS.FINANCE_WRITE),
    validate(reverseEntrySchema),
    controller.reverse,
  );

  router.post(
    '/remittances/:id/reconcile',
    requirePermission(PERMISSIONS.FINANCE_WRITE),
    validate(reviewRemittanceSchema),
    controller.reconcile,
  );
  router.post(
    '/remittances/:id/dispute',
    requirePermission(PERMISSIONS.FINANCE_WRITE),
    validate(reviewRemittanceSchema),
    controller.dispute,
  );

  return router;
}
