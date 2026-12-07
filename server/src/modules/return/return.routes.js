import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { createReturnController } from './return.controller.js';
import {
  escalateReturnSchema,
  listReturnsSchema,
  openReturnSchema,
  returnIdSchema,
} from './return.validation.js';

export function createReturnRouter({ service }) {
  const router = Router();
  const controller = createReturnController(service);

  router.use(requireAuth);

  router.post('/', validate(openReturnSchema), controller.open);
  router.get('/', validate(listReturnsSchema), controller.listMine);
  router.get('/:id', validate(returnIdSchema), controller.getMine);
  router.post('/:id/escalate', validate(escalateReturnSchema), controller.escalate);

  return router;
}
