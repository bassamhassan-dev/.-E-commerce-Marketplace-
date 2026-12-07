import { ROLES } from './roles.js';

/**
 * What an admin may do, named one capability at a time.
 *
 * A route asks for a permission, never for a role: the route says what it
 * needs ("read the money desk"), and this file says which roles hold that.
 * Adding a support role later is one entry in ROLE_PERMISSIONS, not an edit
 * to forty route files, and a support agent can be given the order desk
 * without being given the ledger.
 */
export const PERMISSIONS = Object.freeze({
  DASHBOARD_READ: 'admin.dashboard:read',

  USERS_READ: 'admin.users:read',
  USERS_WRITE: 'admin.users:write',
  // Its own permission on purpose: promoting someone to admin is not the same
  // act as suspending them, and a support role gets one and not the other.
  USERS_ROLES: 'admin.users:roles',

  SELLERS_READ: 'admin.sellers:read',
  SELLERS_WRITE: 'admin.sellers:write',

  CATALOG_READ: 'admin.catalog:read',
  CATALOG_WRITE: 'admin.catalog:write',

  ORDERS_READ: 'admin.orders:read',
  ORDERS_WRITE: 'admin.orders:write',

  COUPONS_READ: 'admin.coupons:read',
  COUPONS_WRITE: 'admin.coupons:write',

  MERCH_READ: 'admin.merch:read',
  MERCH_WRITE: 'admin.merch:write',

  // The site's own words: the copy, the links, the banners and the order of the
  // homepage. Its own pair, because rewriting the storefront's voice is not the
  // same act as editing one promo card.
  SITE_READ: 'admin.site:read',
  SITE_WRITE: 'admin.site:write',

  RETURNS_READ: 'admin.returns:read',
  RETURNS_DECIDE: 'admin.returns:decide',
  // Moving money back to a buyer is the finance desk's act, not a support one.
  RETURNS_REFUND: 'admin.returns:refund',

  FINANCE_READ: 'admin.finance:read',
  FINANCE_WRITE: 'admin.finance:write',

  // What people write to the site, and what buyers say about what arrived. Two
  // pairs, because answering a message and hiding a review are different acts
  // even when one person does both.
  MESSAGES_READ: 'admin.messages:read',
  MESSAGES_WRITE: 'admin.messages:write',
  REVIEWS_READ: 'admin.reviews:read',
  REVIEWS_WRITE: 'admin.reviews:write',
});

export const PERMISSION_VALUES = Object.freeze(Object.values(PERMISSIONS));

/**
 * The one place a role becomes a set of permissions.
 *
 * Adding `support` later looks like this, and nothing else changes:
 *
 *   [ROLES.SUPPORT]: [PERMISSIONS.ORDERS_READ, PERMISSIONS.RETURNS_READ],
 */
export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.CUSTOMER]: Object.freeze([]),
  [ROLES.SELLER]: Object.freeze([]),
  [ROLES.ADMIN]: PERMISSION_VALUES,
});

/** The permissions a role holds. An unknown role holds none. */
export function permissionsFor(role, extra = []) {
  const base = ROLE_PERMISSIONS[role] ?? [];
  if (!Array.isArray(extra) || extra.length === 0) return base;

  // Only names from the catalogue count: a string written into the database by
  // hand must not become a capability nothing here knows about.
  const held = new Set(base);
  for (const permission of extra) {
    if (PERMISSION_VALUES.includes(permission)) held.add(permission);
  }

  return [...held];
}

/** Whether this account holds this permission, by role and by its own list. */
export function hasPermission(user, permission) {
  return permissionsFor(user?.role, user?.permissions).includes(permission);
}
