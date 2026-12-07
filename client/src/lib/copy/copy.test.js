import { describe, expect, it } from 'vitest';

import { copyFor } from './index';

describe('the copy layer', () => {
  it('answers in Arabic by default and in English when asked', () => {
    expect(copyFor('ar', 'header.search')).toBe('بحث');
    expect(copyFor('en', 'header.search')).toBe('Search');
  });

  it('fills the placeholders it is given and leaves the rest alone', () => {
    expect(copyFor('ar', 'photo.results', { count: '٦' })).toContain('٦');
    // A value the caller did not pass stays visible as a placeholder rather
    // than becoming "undefined" in the middle of a sentence.
    expect(copyFor('en', 'photo.results', {})).toContain('{count}');
  });

  it('returns the key itself when a line is missing, so the gap is visible', () => {
    expect(copyFor('ar', 'not.a.real.key')).toBe('not.a.real.key');
  });

  it('has both languages on every line in the header and the photo panel', async () => {
    const { photoSearch } = await import('./photoSearch');
    const { header } = await import('./header');

    for (const [key, row] of Object.entries({ ...header, ...photoSearch })) {
      expect(row.ar, key).toBeTruthy();
      expect(row.en, key).toBeTruthy();
    }
  });
});
