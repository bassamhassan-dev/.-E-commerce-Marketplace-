import { describe, expect, it } from 'vitest';

import {
  FieldEncryptionError,
  createFieldEncryptor,
  parseEncryptionKey,
} from '../../src/shared/crypto/field-encryption.js';
import { maskSecret } from '../../src/shared/utils/mask.js';

const HEX_KEY = '0123456789abcdef'.repeat(4);
const BASE64_KEY = Buffer.alloc(32, 7).toString('base64');
const ACCOUNT = '01012345678';

describe('field encryption', () => {
  it('round-trips a value', () => {
    const encryptor = createFieldEncryptor({ key: HEX_KEY });
    const stored = encryptor.encrypt(ACCOUNT);

    expect(stored).not.toBe(ACCOUNT);
    expect(stored.startsWith('v1.')).toBe(true);
    expect(encryptor.decrypt(stored)).toBe(ACCOUNT);
  });

  it('uses a fresh IV for every value, so the same input never repeats', () => {
    const encryptor = createFieldEncryptor({ key: HEX_KEY });

    const first = encryptor.encrypt(ACCOUNT);
    const second = encryptor.encrypt(ACCOUNT);

    expect(first).not.toBe(second);
    expect(encryptor.decrypt(first)).toBe(ACCOUNT);
    expect(encryptor.decrypt(second)).toBe(ACCOUNT);
  });

  it('refuses a value that was tampered with', () => {
    const encryptor = createFieldEncryptor({ key: HEX_KEY });
    const stored = encryptor.encrypt(ACCOUNT);
    const parts = stored.split('.');
    parts[3] = `${parts[3].slice(0, -2)}AA`;

    expect(() => encryptor.decrypt(parts.join('.'))).toThrow(FieldEncryptionError);
  });

  it('refuses a value encrypted with another key', () => {
    const mine = createFieldEncryptor({ key: HEX_KEY });
    const other = createFieldEncryptor({ key: BASE64_KEY });

    expect(() => mine.decrypt(other.encrypt(ACCOUNT))).toThrow(FieldEncryptionError);
  });

  it('refuses something that is not in the stored format', () => {
    const encryptor = createFieldEncryptor({ key: HEX_KEY });

    expect(() => encryptor.decrypt(ACCOUNT)).toThrow(FieldEncryptionError);
    expect(encryptor.isEncrypted(ACCOUNT)).toBe(false);
    expect(encryptor.isEncrypted(encryptor.encrypt(ACCOUNT))).toBe(true);
  });

  it('accepts a 32-byte key as hex or base64 and rejects anything else', () => {
    expect(parseEncryptionKey(HEX_KEY)).toHaveLength(32);
    expect(parseEncryptionKey(BASE64_KEY)).toHaveLength(32);

    expect(() => parseEncryptionKey('')).toThrow(FieldEncryptionError);
    expect(() => parseEncryptionKey('0123456789abcdef')).toThrow(FieldEncryptionError);
    expect(() => createFieldEncryptor({ key: 'too-short' })).toThrow(FieldEncryptionError);
  });
});

describe('maskSecret', () => {
  it('keeps only the last four characters', () => {
    expect(maskSecret(ACCOUNT)).toBe('••••5678');
  });

  it('never returns the whole value', () => {
    const masked = maskSecret(ACCOUNT);

    expect(masked).not.toContain(ACCOUNT);
    expect(masked.replace(/•/g, '')).toBe('5678');
  });

  it('hides a value shorter than the visible part entirely', () => {
    expect(maskSecret('123')).toBe('•••');
  });

  it('returns null for nothing', () => {
    expect(maskSecret(null)).toBeNull();
    expect(maskSecret('')).toBeNull();
  });
});
