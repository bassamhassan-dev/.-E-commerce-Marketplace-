import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { copyFor } from '../../lib/copy';
import { SearchSuggestions, useSuggestionKeys } from './SearchSuggestions';

const ITEMS = [{ id: 'a', title: 'لابتوب', sub: 'حاسبات' }, { id: 'b', title: 'ماوس' }];
const props = (over = {}) => ({ id: 'sg', open: true, items: ITEMS, ready: true, loading: false, activeIndex: 0, onPick: vi.fn(), onHover: vi.fn(), listLabel: 'اقتراحات', ...over });

describe('the suggestion panel', () => {
  it('draws nothing while closed', () => {
    const { container } = render(<SearchSuggestions {...props({ open: false })} />);
    expect(container.firstChild).toBeNull();
  });

  it('marks the highlighted row and picks the row that is clicked', async () => {
    const p = props();
    render(<SearchSuggestions {...p} />);

    const [first, second] = screen.getAllByRole('option');
    expect(first.getAttribute('aria-selected')).toBe('true');
    expect(second.getAttribute('aria-selected')).toBe('false');
    await userEvent.setup().click(second);
    expect(p.onPick).toHaveBeenCalledWith(1);
  });

  it('says there are no results only once the answer is in', () => {
    const { unmount } = render(<SearchSuggestions {...props({ items: [], ready: false })} />);
    expect(screen.queryByText(copyFor('ar', 'search.noResults'))).toBeNull();
    unmount();

    render(<SearchSuggestions {...props({ items: [] })} />);
    expect(screen.getByText(copyFor('ar', 'search.noResults'))).toBeTruthy();
  });
});

describe('the suggestion keys', () => {
  const keys = (over = {}) => {
    const o = { open: true, count: 3, activeIndex: -1, setActiveIndex: vi.fn(), onPick: vi.fn(), onClose: vi.fn(), ...over };
    return { o, handle: renderHook(() => useSuggestionKeys(o)).result.current };
  };
  const key = (k) => ({ key: k, preventDefault: vi.fn() });

  it('wraps the highlight at both ends', () => {
    const { o, handle } = keys();
    handle(key('ArrowDown'));
    handle(key('ArrowUp'));

    expect(o.setActiveIndex.mock.calls[0][0](2)).toBe(0);
    expect(o.setActiveIndex.mock.calls[1][0](0)).toBe(2);
  });

  it('takes the highlighted row on Enter, and leaves Enter to the form when nothing is highlighted', () => {
    const picked = keys({ activeIndex: 1 });
    const e = key('Enter');
    expect(picked.handle(e)).toBe(true);
    expect(picked.o.onPick).toHaveBeenCalledWith(1);

    const none = keys({ activeIndex: -1 });
    const e2 = key('Enter');
    expect(none.handle(e2)).toBe(false);
    expect(e2.preventDefault).not.toHaveBeenCalled();
  });

  it('closes on Escape, does not trap Tab, and ignores everything while closed', () => {
    const open = keys();
    open.handle(key('Escape'));
    expect(open.o.onClose).toHaveBeenCalled();
    expect(open.handle(key('Tab'))).toBe(false);

    const closed = keys({ open: false });
    expect(closed.handle(key('ArrowDown'))).toBe(false);
    expect(closed.o.setActiveIndex).not.toHaveBeenCalled();
  });
});
