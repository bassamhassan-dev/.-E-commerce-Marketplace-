import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * Field-level encryption for the few values that must not sit in the database
 * as plain text. Today that is one field: the seller payout account number.
 *
 * AES-256-GCM with a fresh random IV per value, and the auth tag stored next to
 * the ciphertext, so a value that was tampered with fails to decrypt instead of
 * coming back as something else.
 *
 * The stored form is one string: `v1.<iv>.<tag>.<ciphertext>`, base64url. The
 * version prefix leaves room to change the format later and still read the old
 * values while they are migrated.
 */

const ALGORITHM = 'aes-256-gcm';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const VERSION = 'v1';
const SEPARATOR = '.';

export class FieldEncryptionError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'FieldEncryptionError';
  }
}

/**
 * Accepts the key as 64 hex characters or as base64 that decodes to 32 bytes.
 * Anything else is a configuration mistake and must stop the boot, never fall
 * back to storing plain text.
 */
export function parseEncryptionKey(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new FieldEncryptionError('PAYOUT_ENCRYPTION_KEY is missing');
  }

  const value = raw.trim();
  const bytes = /^[0-9a-f]{64}$/i.test(value)
    ? Buffer.from(value, 'hex')
    : Buffer.from(value, 'base64');

  if (bytes.length !== KEY_BYTES) {
    throw new FieldEncryptionError(
      `PAYOUT_ENCRYPTION_KEY must decode to ${KEY_BYTES} bytes, got ${bytes.length}`,
    );
  }

  return bytes;
}

export function createFieldEncryptor({ key }) {
  const keyBytes = parseEncryptionKey(key);

  function encrypt(plainText) {
    if (typeof plainText !== 'string' || plainText === '') {
      throw new FieldEncryptionError('Only a non-empty string can be encrypted');
    }

    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, keyBytes, iv);
    const ciphertext = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    return [
      VERSION,
      iv.toString('base64url'),
      tag.toString('base64url'),
      ciphertext.toString('base64url'),
    ].join(SEPARATOR);
  }

  function decrypt(stored) {
    if (typeof stored !== 'string' || stored === '') {
      throw new FieldEncryptionError('Nothing to decrypt');
    }

    const parts = stored.split(SEPARATOR);

    if (parts.length !== 4 || parts[0] !== VERSION) {
      throw new FieldEncryptionError('Unrecognised encrypted value');
    }

    const [, iv, tag, ciphertext] = parts;

    try {
      const decipher = createDecipheriv(ALGORITHM, keyBytes, Buffer.from(iv, 'base64url'));
      decipher.setAuthTag(Buffer.from(tag, 'base64url'));

      return Buffer.concat([
        decipher.update(Buffer.from(ciphertext, 'base64url')),
        decipher.final(),
      ]).toString('utf8');
    } catch (error) {
      throw new FieldEncryptionError('Encrypted value could not be decrypted', { cause: error });
    }
  }

  function isEncrypted(value) {
    return typeof value === 'string' && value.startsWith(`${VERSION}${SEPARATOR}`);
  }

  return { encrypt, decrypt, isEncrypted };
}
