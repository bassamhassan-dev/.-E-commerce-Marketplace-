import { AppError } from '../errors/app-error.js';
import { ROLES } from '../constants/roles.js';
import { asyncHandler } from '../utils/async-handler.js';

function readField(resource, field) {
  return field.split('.').reduce((value, key) => (value == null ? value : value[key]), resource);
}

function idOf(value) {
  if (value == null) return null;
  return String(value._id ?? value);
}

/**
 * Ownership is checked on top of the role, never instead of it: a seller may
 * touch a product only when that product's store belongs to them.
 */
export function isOwner(resource, userId, field = 'owner') {
  if (!resource || userId == null) return false;
  const ownerId = idOf(readField(resource, field));
  const currentId = idOf(userId);
  return ownerId !== null && ownerId === currentId;
}

export function assertOwnership({
  user,
  resource,
  field = 'owner',
  allowAdmin = false,
  resourceName = 'Resource',
}) {
  if (allowAdmin && user?.role === ROLES.ADMIN) return resource;

  if (!isOwner(resource, user?.id ?? user?._id, field)) {
    throw new AppError('NOT_RESOURCE_OWNER', `${resourceName} does not belong to you`);
  }

  return resource;
}

/**
 * Loads the resource, 404s when it does not exist, 403s when it is someone else's,
 * and hands it to the handler on `req[attachAs]`.
 */
export function requireOwnership({
  load,
  field = 'owner',
  allowAdmin = false,
  resourceName = 'Resource',
  attachAs = 'resource',
}) {
  return asyncHandler(async (req, _res, next) => {
    const resource = await load(req);

    if (!resource) {
      throw new AppError('NOT_FOUND', `${resourceName} not found`);
    }

    assertOwnership({ user: req.user, resource, field, allowAdmin, resourceName });
    req[attachAs] = resource;
    next();
  });
}
