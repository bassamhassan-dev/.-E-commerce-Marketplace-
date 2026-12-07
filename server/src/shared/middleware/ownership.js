import { AppError } from '../errors/app-error.js';
import { ROLES } from '../constants/roles.js';
import { asyncHandler } from '../utils/async-handler.js';
import { recordAuditEntry } from '../../modules/audit/audit-log.service.js';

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

/**
 * A resource that exists but belongs to someone else looks exactly like a
 * resource that does not exist: NOT_FOUND. Otherwise a seller could probe the
 * catalog for other sellers' stores, drafts and orders just by watching for
 * 403 instead of 404.
 *
 * A route whose existence is public by design - a published product in the
 * catalog that simply is not yours to edit - opts out with revealExistence: true
 * and gets NOT_RESOURCE_OWNER instead.
 *
 * There is no admin bypass here. Admin access is the middleware's job, because
 * it has to be recorded (see requireOwnership).
 */
export function assertOwnership({
  user,
  resource,
  field = 'owner',
  revealExistence = false,
  resourceName = 'Resource',
}) {
  if (isOwner(resource, user?.id ?? user?._id, field)) return resource;

  if (revealExistence) {
    throw new AppError('NOT_RESOURCE_OWNER', `${resourceName} does not belong to you`);
  }

  throw new AppError('NOT_FOUND', `${resourceName} not found`);
}

/**
 * Loads the resource, hides it from anyone who does not own it, and hands it to
 * the handler on `req[attachAs]`.
 *
 * allowAdmin is opt-in per route and only valid together with an `audit`
 * action: an admin bypass that leaves no record does not exist. Every use of
 * the bypass writes one append-only audit entry naming the admin and the
 * resource.
 */
export function requireOwnership({
  load,
  field = 'owner',
  resourceName = 'Resource',
  revealExistence = false,
  allowAdmin = false,
  audit,
  attachAs = 'resource',
}) {
  if (allowAdmin && !(audit?.action && audit?.resourceType)) {
    throw new Error(
      `requireOwnership(${resourceName}): allowAdmin needs an audit { action, resourceType } so the bypass is recorded. ` +
        'A route that cannot record the bypass does not get the bypass.',
    );
  }

  return asyncHandler(async (req, _res, next) => {
    const resource = await load(req);

    if (!resource) throw new AppError('NOT_FOUND', `${resourceName} not found`);

    const userId = req.user?.id ?? req.user?._id;

    if (isOwner(resource, userId, field)) {
      req[attachAs] = resource;
      return next();
    }

    if (allowAdmin && req.user?.role === ROLES.ADMIN) {
      await recordAuditEntry({
        actor: req.user,
        action: audit.action,
        resourceType: audit.resourceType,
        resourceId: resource._id ?? resource.id,
        method: req.method,
        path: req.originalUrl,
        requestId: req.id,
        ip: req.ip,
      });

      req[attachAs] = resource;
      return next();
    }

    assertOwnership({ user: req.user, resource, field, revealExistence, resourceName });

    return next();
  });
}
