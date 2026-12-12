import { afterEach, describe, expect, it } from 'vitest';

import {
  arabicCount,
  discountPercent,
  fullDate,
  initialOf,
  money,
  moneyFromMinor,
  formatCount,
  formatMoney,
  nameOf,
  piastresToPounds,
  setCurrentLanguage,
  timeAgo,
  toArabicDigits,
} from './format';

afterEach(() => setCurrentLanguage('ar'));

describe('a count typed on an Arabic keyboard', () => {
  afterEach(() => setCurrentLanguage('ar'));

  it('reads ٦٦ and 66 as the same number', () => {
    setCurrentLanguage('ar');
    expect(formatCount('٦٦')).toBe('٦٦');
    expect(formatCount('66')).toBe('٦٦');
    expect(formatCount(66)).toBe('٦٦');

    setCurrentLanguage('en');
    expect(formatCount('٦٦')).toBe('66');
  });

  it('never prints NaN for something that is not a number', () => {
    setCurrentLanguage('ar');
    expect(formatCount('أرضي')).toBe('أرضي');
    expect(formatCount('NaN')).toBe('NaN');
    expect(formatCount(undefined)).toBe('٠');
  });
});

describe('money', () => {
  it('writes whole pounds in Arabic digits with the shop mark, and in Latin with the code in English', () => {
    expect(money(1250)).toBe(`${toArabicDigits('1,250')} ج.م`);
    setCurrentLanguage('en');
    expect(money(1250)).toBe('1,250 EGP');
  });

  it('treats a missing value as zero rather than printing NaN', () => {
    setCurrentLanguage('en');
    expect(money(undefined)).toBe('0 EGP');
    expect(moneyFromMinor(null)).toBe('0 EGP');
  });

  it('converts piastres to pounds, keeping piastres on a price that has them', () => {
    setCurrentLanguage('en');
    expect(piastresToPounds(105000)).toBe(1050);
    expect(moneyFromMinor({ amount: 105000, currency: 'EGP' })).toBe('1,050 EGP');
    expect(moneyFromMinor(105050)).toBe('1,050.50 EGP');
  });

  it('shortens big totals and never shortens a small one', () => {
    setCurrentLanguage('en');
    expect(formatMoney({ amount: 4_560_000 })).toBe('45,600 EGP');
    expect(formatMoney({ amount: 4_560_000 }, { compact: true })).toBe('45.6k EGP');
    expect(formatMoney({ amount: 250_000_000 }, { compact: true })).toBe('2.5M EGP');
    expect(formatMoney({ amount: 99_900 }, { compact: true })).toBe('999 EGP');
    expect(formatMoney(undefined)).toBe('0 EGP');
  });

  it('shows a discount only when the old price is really higher', () => {
    expect(discountPercent(80, 100)).toBe(20);
    expect(discountPercent(100, 100)).toBeNull();
    expect(discountPercent(120, 100)).toBeNull();
    expect(discountPercent(80, 0)).toBeNull();
    expect(discountPercent(80, undefined)).toBeNull();
  });
});

describe('words and numbers', () => {
  it('turns digits into Arabic-Indic digits', () => {
    expect(toArabicDigits('2026-12-09')).toBe('٢٠٢٦-١٢-٠٩');
  });

  it('agrees an Arabic noun with its count', () => {
    const forms = { one: 'منتج', two: 'منتجين', few: 'منتجات', many: 'منتج' };
    expect(arabicCount(1, forms)).toBe('منتج');
    expect(arabicCount(2, forms)).toBe('منتجين');
    expect(arabicCount(5, forms)).toBe('٥ منتجات');
    expect(arabicCount(11, forms)).toBe('١١ منتج');
  });

  it('reads a name in the language on screen, and falls back to the other', () => {
    expect(nameOf({ ar: 'سماعة', en: 'Headphones' })).toBe('سماعة');
    expect(nameOf({ en: 'Headphones' })).toBe('Headphones');
    expect(nameOf('plain')).toBe('plain');
    expect(nameOf(null)).toBe('');
    setCurrentLanguage('en');
    expect(nameOf({ ar: 'سماعة', en: 'Headphones' })).toBe('Headphones');
    expect(nameOf({ ar: 'سماعة' })).toBe('سماعة');
  });

  it('takes the letter a shop is known by, dropping the article', () => {
    expect(initialOf('النور للإلكترونيات')).toBe('ن');
    expect(initialOf('Dokkan')).toBe('D');
    expect(initialOf('')).toBe('د');
    expect(initialOf(undefined, 'x')).toBe('x');
  });
});

describe('time', () => {
  const now = Date.parse('2026-12-09T12:00:00Z');
  const ago = (ms) => new Date(now - ms).toISOString();

  it('says how long ago, in English', () => {
    setCurrentLanguage('en');
    expect(timeAgo(ago(10_000), now)).toBe('just now');
    expect(timeAgo(ago(60_000), now)).toBe('1 minute ago');
    expect(timeAgo(ago(5 * 60_000), now)).toBe('5 minutes ago');
    expect(timeAgo(ago(3 * 3_600_000), now)).toBe('3 hours ago');
    expect(timeAgo(ago(2 * 86_400_000), now)).toBe('2 days ago');
    expect(timeAgo(ago(65 * 86_400_000), now)).toBe('2 months ago');
  });

  it('says it in Arabic with the right plural', () => {
    expect(timeAgo(ago(10_000), now)).toBe('دلوقتي');
    expect(timeAgo(ago(120_000), now)).toBe('من دقيقتين');
    expect(timeAgo(ago(5 * 60_000), now)).toBe('من ٥ دقايق');
  });

  it('never prints "NaN" for a bad date, and never goes negative for a future one', () => {
    expect(timeAgo('garbage', now)).toBe('');
    setCurrentLanguage('en');
    expect(timeAgo(new Date(now + 600_000).toISOString(), now)).toBe('just now');
    expect(fullDate('garbage')).toBe('');
    expect(fullDate('2026-12-09T12:00:00Z')).toBe('9 Dec 2026');
  });
});
