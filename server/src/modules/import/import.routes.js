import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { requireActiveStore } from '../seller/store.middleware.js';
import { commitSchema, previewSchema } from './import.validation.js';

/**
 * A seller's own catalog, uploaded as a sheet.
 *
 * Reading a sheet costs provider calls, so the preview sits behind the same
 * per-account limiter the writing service uses. The commit creates drafts only:
 * publishing stays a deliberate action on each product.
 */
export function createImportRouter({ service, rateLimiters }) {
  const router = Router();

  router.use(requireAuth, requireRole(ROLES.SELLER), requireActiveStore());

  router.post(
    '/preview',
    rateLimiters.ai,
    validate(previewSchema),
    asyncHandler(async (req, res) => sendSuccess(res, await service.preview(req.body))),
  );

  router.post(
    '/commit',
    validate(commitSchema),
    asyncHandler(async (req, res) =>
      sendSuccess(res, await service.commit({ store: req.store, rows: req.body.rows })),
    ),
  );

  return router;
}
