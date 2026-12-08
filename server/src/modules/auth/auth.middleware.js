import { AppError } from '../../shared/errors/app-error.js';
import { permissionsFor } from '../../shared/constants/index.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { User } from '../user/user.model.js';
import { verifyAccessToken } from './auth.tokens.js';

/**
 * Verifies the access token, then loads the account from the database.
 * The lookup is deliberate: a token stays valid for 15 minutes, and a deleted
 * or changed account must stop working now, not when the token expires.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');

  if (!token || scheme.toLowerCase() !== 'bearer') {
    throw new AppError(
      'UNAUTHENTICATED',
      'Send the access token in the Authorization: Bearer <token> header',
    );
  }

  const payload = verifyAccessToken(token, req.app.locals.config);
  const user = await User.findById(payload.sub);

  if (!user) throw new AppError('UNAUTHENTICATED', 'This account no longer exists');
  if (user.deletedAt) throw new AppError('ACCOUNT_DELETED');
  // A suspension takes effect on the next request, not when the token expires.
  if (user.status === 'suspended') throw new AppError('ACCOUNT_SUSPENDED');

  req.user = user;
  req.auth = { tokenType: payload.type };
  next();
});

// Read by the API docs generator, which builds the document from the routes
// themselves instead of a second list that could drift.
requireAuth.docs = { auth: 'bearer' };

/**
 * Roles are the first gate only. A seller who passes this check still has to
 * pass an ownership check on the resource itself (see shared/middleware/ownership).
 */
export function requireRole(...roles) {
  const allowed = roles.flat();

  const guard = (req, _res, next) => {
    if (!req.user) return next(new AppError('UNAUTHENTICATED'));

    if (!allowed.includes(req.user.role)) {
      return next(
        new AppError(
          'ROLE_FORBIDDEN',
          `This action needs one of these roles: ${allowed.join(', ')}`,
        ),
      );
    }

    return next();
  };

  guard.docs = { roles: allowed };
  return guard;
}

/**
 * The gate the admin surface uses. A route names the capability it needs, and
 * the role-to-permission map in shared/constants/permissions.js decides who
 * holds it, so a new staff role never means touching the route files.
 *
 * A missing permission answers with the same ROLE_FORBIDDEN a wrong role
 * always did: from outside, "your account is not allowed to do this" is the
 * same answer either way, and it does not tell a caller which role would work.
 */
export function requirePermission(...permissions) {
  const needed = permissions.flat();

  const guard = (req, _res, next) => {
    if (!req.user) return next(new AppError('UNAUTHENTICATED'));

    const held = permissionsFor(req.user.role, req.user.permissions);
    const missing = needed.filter((permission) => !held.includes(permission));

    if (missing.length > 0) {
      return next(
        new AppError(
          'ROLE_FORBIDDEN',
          `This action needs ${missing.length === 1 ? 'the permission' : 'the permissions'}: ${missing.join(', ')}`,
        ),
      );
    }

    return next();
  };

  guard.docs = { permissions: needed };
  return guard;
}

/**
 * Loads the account when a valid access token is present, and does nothing when
 * it is not. For the few endpoints a visitor may use - site feedback is the one
 * so far - where a signed-in sender is tied to their account but a missing token
 * is not an error.
 *
 * A token that is present but invalid is ignored rather than rejected: the
 * visitor can still send the message, and it is stored without an account.
 */
const attachUser = asyncHandler(async (req, _res, next) => {
  const header = req.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');

  if (!token || scheme.toLowerCase() !== 'bearer') return next();

  try {
    const payload = verifyAccessToken(token, req.app.locals.config);
    const user = await User.findById(payload.sub);
    if (user) req.user = user;
  } catch {
    /* an expired or malformed token is simply not a session */
  }

  return next();
});

// Optional auth: the route works signed out, and a token is read when present.
attachUser.docs = { authOptional: true };

export const attachUserIfSignedIn = attachUser;
