import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useToast } from './toast';

/* The toast is the only feedback a tap gets, so it has to leave on its own:
   a line that stays is a line the shopper has to dismiss by leaving the page. */
describe('the toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useToast.setState({ message: '' });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('goes away on its own', () => {
    useToast.getState().show('Required');

    expect(useToast.getState().message).toBe('Required');

    vi.advanceTimersByTime(2400);

    expect(useToast.getState().message).toBe('');
  });

  it('gives a second message its own full time', () => {
    useToast.getState().show('أُضيف إلى العربة');
    vi.advanceTimersByTime(2000);

    useToast.getState().show('مش قادرين نضيف الحاجة للعربة. جرّب تاني.');
    vi.advanceTimersByTime(2000);

    expect(useToast.getState().message).toBe('مش قادرين نضيف الحاجة للعربة. جرّب تاني.');

    vi.advanceTimersByTime(400);

    expect(useToast.getState().message).toBe('');
  });
});
