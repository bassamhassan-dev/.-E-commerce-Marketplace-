import { AppError } from '../../shared/errors/app-error.js';
import { LEDGER_ACCOUNTS } from './ledger.accounts.js';

/**
 * The three rules the ledger cannot break, in one place so they can be tested
 * without a database:
 *
 *  1. an entry touches exactly two accounts
 *  2. every line is one positive integer on one side, never both, never a float
 *  3. the debits and the credits are the same number
 */
export function assertBalanced(lines) {
  if (!Array.isArray(lines) || lines.length !== 2) {
    throw new AppError('LEDGER_UNBALANCED', 'A ledger entry has to touch exactly two accounts');
  }

  let debits = 0;
  let credits = 0;

  for (const line of lines) {
    if (!LEDGER_ACCOUNTS[line.account]) {
      throw new AppError('LEDGER_UNBALANCED', `Unknown ledger account: ${line.account}`);
    }

    const debit = line.debit ?? 0;
    const credit = line.credit ?? 0;

    for (const amount of [debit, credit]) {
      if (!Number.isInteger(amount) || amount < 0) {
        throw new AppError(
          'LEDGER_UNBALANCED',
          'Ledger amounts are integer piasters and never negative',
        );
      }
    }

    if (debit > 0 === credit > 0) {
      throw new AppError(
        'LEDGER_UNBALANCED',
        'Each ledger line is either a debit or a credit, not both and not neither',
      );
    }

    debits += debit;
    credits += credit;
  }

  if (debits !== credits) {
    throw new AppError(
      'LEDGER_UNBALANCED',
      `Debits (${debits}) and credits (${credits}) do not match`,
    );
  }

  if (debits <= 0) {
    throw new AppError('LEDGER_UNBALANCED', 'A ledger entry has to move a positive amount');
  }

  return debits;
}

/** The commission on a base, in integer piasters, rounded once at the end. */
export function commissionFor({ base, rateBps }) {
  if (!Number.isInteger(base) || base < 0) {
    throw new AppError('LEDGER_UNBALANCED', 'The commission base is integer piasters');
  }
  if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10_000) {
    throw new AppError('LEDGER_UNBALANCED', 'A commission rate is basis points, 0 to 10000');
  }

  return Math.round((base * rateBps) / 10_000);
}

/** Signed balance of one account from its lines, on the account's normal side. */
export function balanceOf(lines, account) {
  const definition = LEDGER_ACCOUNTS[account];
  if (!definition) return 0;

  return lines.reduce((total, line) => {
    if (line.account !== account) return total;
    const amount = (line.debit ?? 0) - (line.credit ?? 0);

    return total + (definition.normalSide === 'debit' ? amount : -amount);
  }, 0);
}
