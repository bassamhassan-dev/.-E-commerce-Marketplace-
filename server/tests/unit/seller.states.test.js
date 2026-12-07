import { describe, expect, it } from 'vitest';

import {
  APPLICATION_TRANSITIONS,
  SELLER_STORE_TRANSITIONS,
  STORE_STATUS,
  STORE_TRANSITIONS,
  assertTransition,
  canTransition,
} from '../../src/modules/seller/seller.states.js';

describe('application state machine', () => {
  it('lets an admin decide on a pending application', () => {
    expect(canTransition(APPLICATION_TRANSITIONS, 'pending', 'approved')).toBe(true);
    expect(canTransition(APPLICATION_TRANSITIONS, 'pending', 'rejected')).toBe(true);
    expect(canTransition(APPLICATION_TRANSITIONS, 'pending', 'more_information_required')).toBe(
      true,
    );
  });

  it('lets a seller answer an information request', () => {
    expect(canTransition(APPLICATION_TRANSITIONS, 'more_information_required', 'pending')).toBe(
      true,
    );
  });

  it('treats approved and rejected as final', () => {
    for (const to of ['pending', 'approved', 'rejected', 'more_information_required']) {
      expect(canTransition(APPLICATION_TRANSITIONS, 'approved', to)).toBe(false);
      expect(canTransition(APPLICATION_TRANSITIONS, 'rejected', to)).toBe(false);
    }
  });

  it('refuses an unknown starting state', () => {
    expect(canTransition(APPLICATION_TRANSITIONS, 'archived', 'approved')).toBe(false);
  });
});

describe('store state machine', () => {
  it('lets an admin suspend and lift a suspension', () => {
    expect(canTransition(STORE_TRANSITIONS, 'active', 'suspended')).toBe(true);
    expect(canTransition(STORE_TRANSITIONS, 'suspended', 'active')).toBe(true);
  });

  it('never lets a seller undo a suspension', () => {
    expect(
      canTransition(SELLER_STORE_TRANSITIONS, STORE_STATUS.SUSPENDED, STORE_STATUS.ACTIVE),
    ).toBe(false);
  });

  it('lets a seller close and reopen their own store', () => {
    expect(canTransition(SELLER_STORE_TRANSITIONS, 'active', 'deactivated')).toBe(true);
    expect(canTransition(SELLER_STORE_TRANSITIONS, 'deactivated', 'active')).toBe(true);
  });
});

describe('assertTransition', () => {
  it('passes a legal move through', () => {
    expect(() =>
      assertTransition(STORE_TRANSITIONS, 'active', 'suspended', 'The store'),
    ).not.toThrow();
  });

  it('throws INVALID_STATE_TRANSITION with the states named', () => {
    expect(() =>
      assertTransition(APPLICATION_TRANSITIONS, 'approved', 'rejected', 'The application'),
    ).toThrowError(expect.objectContaining({ code: 'INVALID_STATE_TRANSITION', status: 409 }));

    expect(() =>
      assertTransition(APPLICATION_TRANSITIONS, 'approved', 'rejected', 'The application'),
    ).toThrowError(/approved.*rejected/);
  });
});
