import { AppError } from '../errors/app-error.js';

/**
 * A transition table is the whole rule: `{ from: [to, ...] }`. Anything not
 * listed is refused with a 409 that names both states, so a caller can tell
 * "not allowed" from "not found".
 */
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
