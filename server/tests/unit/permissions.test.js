import { describe, expect, it } from 'vitest';

import {
  PERMISSIONS,
  PERMISSION_VALUES,
  ROLE_PERMISSIONS,
  ROLE_VALUES,
  ROLES,
  hasPermission,
  permissionsFor,
} from '../../src/shared/constants/index.js';

describe('role permissions', () => {
  it('gives every role an entry, so a new role cannot silently hold nothing', () => {
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual([...ROLE_VALUES].sort());
  });

  it('gives an admin every permission there is', () => {
    expect([...permissionsFor(ROLES.ADMIN)].sort()).toEqual([...PERMISSION_VALUES].sort());
    expect(hasPermission({ role: ROLES.ADMIN }, PERMISSIONS.USERS_ROLES)).toBe(true);
  });

  it('gives a customer and a seller no admin permission at all', () => {
    for (const role of [ROLES.CUSTOMER, ROLES.SELLER]) {
      const held = permissionsFor(role).filter((permission) =>
        PERMISSION_VALUES.includes(permission),
      );
      expect(held).toEqual([]);
    }
  });

  it('gives an unknown or missing role nothing', () => {
    expect(permissionsFor('support')).toEqual([]);
    expect(permissionsFor(undefined)).toEqual([]);
    expect(hasPermission({}, PERMISSIONS.ORDERS_READ)).toBe(false);
  });

  it('keeps the money desk separate from the order desk', () => {
    // The split that makes a support role possible: reading orders does not
    // mean touching the ledger, and promoting an account is its own permission.
    expect(PERMISSIONS.ORDERS_READ).not.toBe(PERMISSIONS.FINANCE_READ);
    expect(PERMISSIONS.USERS_WRITE).not.toBe(PERMISSIONS.USERS_ROLES);
  });
});
