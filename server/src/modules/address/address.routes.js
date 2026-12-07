import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { createAddressController } from './address.controller.js';
import { addressIdSchema, createAddressSchema, updateAddressSchema } from './address.validation.js';

/** Addresses belong to the account, whatever its role. */
export function createAddressRouter({ service }) {
  const router = Router();
  const controller = createAddressController(service);

  router.use(requireAuth);

  router.get('/', controller.list);
  router.post('/', validate(createAddressSchema), controller.create);
  router.patch('/:id', validate(updateAddressSchema), controller.update);
  router.delete('/:id', validate(addressIdSchema), controller.remove);
  router.post('/:id/default', validate(addressIdSchema), controller.setDefault);

  return router;
}
