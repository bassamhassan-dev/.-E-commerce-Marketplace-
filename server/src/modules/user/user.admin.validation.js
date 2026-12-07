import { z } from 'zod';

import { PERMISSION_VALUES, ROLE_VALUES } from '../../shared/constants/index.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Not a valid id');

export const listUsersSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(80).optional(),
    role: z.enum(ROLE_VALUES).optional(),
    status: z.enum(['active', 'suspended', 'deleted']).optional(),
  }),
});

export const userIdSchema = z.object({ params: z.object({ id: objectId }) });

export const suspendUserSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ reason: z.string().trim().max(300).optional() }).default({}),
});

/**
 * The account's own capabilities. Only names from the catalogue are accepted:
 * a typo is a 422, not a permission nothing enforces.
 */
export const setPermissionsSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ permissions: z.array(z.enum(PERMISSION_VALUES)).max(60) }),
});

export const changeRoleSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ role: z.enum(ROLE_VALUES) }),
});
