import { describe, expect, it } from 'vitest';

import { LEDGER_ACCOUNT } from '../../src/modules/ledger/ledger.accounts.js';
import { assertBalanced, balanceOf, commissionFor } from '../../src/modules/ledger/ledger.rules.js';

function codeOf(fn) {
  try {
    fn();
  } catch (error) {
    return error.code;
  }

  return null;
}

const DEBIT = { account: LEDGER_ACCOUNT.COD_IN_TRANSIT, debit: 10_000 };
const CREDIT = { account: LEDGER_ACCOUNT.SELLER_PAYABLE, credit: 10_000 };

describe('ledger balance rule', () => {
  it('accepts two lines that match', () => {
    expect(assertBalanced([DEBIT, CREDIT])).toBe(10_000);
  });

  it('refuses an entry that does not touch exactly two accounts', () => {
    expect(codeOf(() => assertBalanced([DEBIT]))).toBe('LEDGER_UNBALANCED');
    expect(codeOf(() => assertBalanced([DEBIT, CREDIT, DEBIT]))).toBe('LEDGER_UNBALANCED');
  });

  it('refuses debits and credits that do not match', () => {
    expect(codeOf(() => assertBalanced([DEBIT, { ...CREDIT, credit: 9_999 }]))).toBe(
      'LEDGER_UNBALANCED',
    );
  });

  it('refuses a line that is both, or neither', () => {
    expect(
      codeOf(() =>
        assertBalanced([{ account: LEDGER_ACCOUNT.COD_IN_TRANSIT, debit: 5, credit: 5 }, CREDIT]),
      ),
    ).toBe('LEDGER_UNBALANCED');
    expect(codeOf(() => assertBalanced([{ account: LEDGER_ACCOUNT.COD_IN_TRANSIT }, CREDIT]))).toBe(
      'LEDGER_UNBALANCED',
    );
  });

  it('refuses fractions, negatives and an unknown account', () => {
    expect(codeOf(() => assertBalanced([{ ...DEBIT, debit: 10.5 }, CREDIT]))).toBe(
      'LEDGER_UNBALANCED',
    );
    expect(codeOf(() => assertBalanced([{ ...DEBIT, debit: -10 }, CREDIT]))).toBe(
      'LEDGER_UNBALANCED',
    );
    expect(codeOf(() => assertBalanced([{ account: 'cash', debit: 10 }, CREDIT]))).toBe(
      'LEDGER_UNBALANCED',
    );
  });

  it('refuses an entry that moves nothing', () => {
    expect(
      codeOf(() =>
        assertBalanced([
          { account: LEDGER_ACCOUNT.COD_IN_TRANSIT, debit: 0 },
          { account: LEDGER_ACCOUNT.SELLER_PAYABLE, credit: 0 },
        ]),
      ),
    ).toBe('LEDGER_UNBALANCED');
  });
});

describe('commission', () => {
  it('is basis points of the base, in integer piasters', () => {
    expect(commissionFor({ base: 100_000, rateBps: 500 })).toBe(5000);
    expect(commissionFor({ base: 100_000, rateBps: 0 })).toBe(0);
    expect(commissionFor({ base: 100_000, rateBps: 10_000 })).toBe(100_000);
  });

  it('rounds once, to the nearest piaster', () => {
    expect(commissionFor({ base: 129_900, rateBps: 250 })).toBe(3248);
    expect(commissionFor({ base: 33_333, rateBps: 333 })).toBe(1110);
  });

  it('refuses a rate outside 0 to 10000 basis points', () => {
    expect(codeOf(() => commissionFor({ base: 100, rateBps: 10_001 }))).toBe('LEDGER_UNBALANCED');
    expect(codeOf(() => commissionFor({ base: 100, rateBps: -1 }))).toBe('LEDGER_UNBALANCED');
  });
});

describe('account balance', () => {
  it('reads a debit account on its debit side and a credit account on its credit side', () => {
    const lines = [
      { account: LEDGER_ACCOUNT.COMMISSION_RECEIVABLE, debit: 5000 },
      { account: LEDGER_ACCOUNT.COMMISSION_REVENUE, credit: 5000 },
    ];

    expect(balanceOf(lines, LEDGER_ACCOUNT.COMMISSION_RECEIVABLE)).toBe(5000);
    expect(balanceOf(lines, LEDGER_ACCOUNT.COMMISSION_REVENUE)).toBe(5000);
  });

  it('nets a payment against the receivable', () => {
    const lines = [
      { account: LEDGER_ACCOUNT.PLATFORM_CASH, debit: 5000 },
      { account: LEDGER_ACCOUNT.COMMISSION_RECEIVABLE, credit: 5000 },
    ];

    expect(balanceOf(lines, LEDGER_ACCOUNT.COMMISSION_RECEIVABLE)).toBe(-5000);
  });
});
