import { AppError } from '../../shared/errors/app-error.js';

/**
 * Two separate state machines, on purpose:
 *  - the application: what the seller asked for and what the admin decided
 *  - the store: whether the approved store may sell right now
 * Keeping them apart means a suspended store does not lose its approved
 * application, and a rejected application never had a store to begin with.
 */
export const APPLICATION_STATUS = Object.freeze({
  PENDING: 'pending',
  MORE_INFORMATION_REQUIRED: 'more_information_required',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

export const APPLICATION_STATUS_VALUES = Object.freeze(Object.values(APPLICATION_STATUS));

export const STORE_STATUS = Object.freeze({
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  DEACTIVATED: 'deactivated',
});

export const STORE_STATUS_VALUES = Object.freeze(Object.values(STORE_STATUS));

export const APPLICATION_TRANSITIONS = Object.freeze({
  [APPLICATION_STATUS.PENDING]: [
    APPLICATION_STATUS.MORE_INFORMATION_REQUIRED,
    APPLICATION_STATUS.APPROVED,
    APPLICATION_STATUS.REJECTED,
  ],
  [APPLICATION_STATUS.MORE_INFORMATION_REQUIRED]: [
    APPLICATION_STATUS.PENDING,
    APPLICATION_STATUS.APPROVED,
    APPLICATION_STATUS.REJECTED,
  ],
  [APPLICATION_STATUS.APPROVED]: [],
  [APPLICATION_STATUS.REJECTED]: [],
});

export const STORE_TRANSITIONS = Object.freeze({
  [STORE_STATUS.ACTIVE]: [STORE_STATUS.SUSPENDED, STORE_STATUS.DEACTIVATED],
  [STORE_STATUS.SUSPENDED]: [STORE_STATUS.ACTIVE],
  [STORE_STATUS.DEACTIVATED]: [STORE_STATUS.ACTIVE],
});

/**
 * What the seller may do to their own store. A suspension is an admin decision,
 * so a seller cannot lift it: only deactivation is theirs to undo.
 */
export const SELLER_STORE_TRANSITIONS = Object.freeze({
  [STORE_STATUS.ACTIVE]: [STORE_STATUS.DEACTIVATED],
  [STORE_STATUS.SUSPENDED]: [],
  [STORE_STATUS.DEACTIVATED]: [STORE_STATUS.ACTIVE],
});

/** States an admin may still decide on. */
export const OPEN_APPLICATION_STATUSES = Object.freeze([
  APPLICATION_STATUS.PENDING,
  APPLICATION_STATUS.MORE_INFORMATION_REQUIRED,
]);

export function canTransition(transitions, from, to) {
  return (transitions[from] ?? []).includes(to);
}

export function assertTransition(transitions, from, to, subject) {
  if (!canTransition(transitions, from, to)) {
    throw new AppError(
      'INVALID_STATE_TRANSITION',
      `${subject} cannot move from "${from}" to "${to}"`,
    );
  }
}
