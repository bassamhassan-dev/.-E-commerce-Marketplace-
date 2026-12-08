import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ERROR_DEFINITIONS } from '../../src/shared/errors/error-codes.js';

/**
 * The error code is the contract: a client branches on it and never on the
 * message. That only holds if every code is a name a client can branch on and
 * if nothing throws a code the contract does not have, because `AppError`
 * quietly answers INTERNAL_ERROR for a code it does not recognise, and a client
 * that was branching on the real one never hears about it.
 */
const CODE_SHAPE = /^[A-Z][A-Z0-9_]*$/;

function sourceFiles(dir, found = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'test') continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      sourceFiles(path, found);
      continue;
    }
    if (/\.js$/.test(entry)) found.push(path);
  }

  return found;
}

describe('the error contract', () => {
  it('names every code the way a client can branch on it', () => {
    const bad = Object.keys(ERROR_DEFINITIONS).filter(
      (code) => code.length < 3 || !CODE_SHAPE.test(code),
    );

    expect(bad).toEqual([]);
  });

  it('gives every code a status and a message that is not the code', () => {
    for (const [code, definition] of Object.entries(ERROR_DEFINITIONS)) {
      expect(definition.status, code).toBeGreaterThanOrEqual(400);
      expect(definition.status, code).toBeLessThan(600);
      expect(definition.message, code).toBeTruthy();
      expect(definition.message, code).not.toBe(code);
    }
  });

  it('never throws a code the contract does not define', () => {
    const unknown = [];

    for (const file of sourceFiles(resolve(import.meta.dirname, '../../src'))) {
      const text = readFileSync(file, 'utf8');

      for (const match of text.matchAll(/new AppError\(\s*'([^']*)'/g)) {
        if (!ERROR_DEFINITIONS[match[1]]) unknown.push(`${file}: ${match[1]}`);
      }
    }

    expect(unknown).toEqual([]);
  });

  it('gives the 429 a name, not a placeholder', () => {
    expect(ERROR_DEFINITIONS.RATE_LIMITED.status).toBe(429);
    expect(CODE_SHAPE.test(ERROR_DEFINITIONS.RATE_LIMITED.message)).toBe(false);
  });
});
