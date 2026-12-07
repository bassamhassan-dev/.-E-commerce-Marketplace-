import bcrypt from 'bcryptjs';

export function hashPassword(plainPassword, rounds) {
  return bcrypt.hash(plainPassword, rounds);
}

export function verifyPassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}

/**
 * A real hash of a value nobody knows, used to spend the same time on a login
 * for an email that does not exist as on one that does.
 */
export const DUMMY_PASSWORD_HASH = bcrypt.hashSync('not-a-real-password', 10);
