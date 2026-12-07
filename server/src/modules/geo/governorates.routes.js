import { Router } from 'express';

import { GOVERNORATES } from '../../shared/geo/governorates.js';
import { sendSuccess } from '../../shared/utils/response.js';

/**
 * The 27 governorates, from the list the address rules already validate
 * against. Public: the storefront needs the picker before anyone signs in, and
 * a client that hard-codes the list drifts the moment the server adds one.
 */
export function createGovernoratesRouter() {
  const router = Router();

  router.get('/', (_req, res) =>
    sendSuccess(res, {
      governorates: GOVERNORATES.map((governorate) => ({
        code: governorate.slug,
        name: { ar: governorate.ar, en: governorate.en },
      })),
    }),
  );

  return router;
}
