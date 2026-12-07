export const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  SELLER: 'seller',
  ADMIN: 'admin',
});

export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

/**
 * Roles a visitor may pick at registration.
 * Admin is never self-registered: it is created with `npm run create-admin`.
 */
export const SELF_REGISTERABLE_ROLES = Object.freeze([ROLES.CUSTOMER, ROLES.SELLER]);
