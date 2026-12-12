import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { STORAGE_KEY, applyTheme, readChoice, useTheme } = await import('./useTheme');
const { useHoverMenu } = await import('./useHoverMenu');

function stubMatchMedia(matches) {
  const listeners = {};
  const media = {
    matches,
    addEventListener: (event, handler) => {
      listeners[event] = handler;
    },
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('matchMedia', vi.fn(() => media));
  return { media, listeners };
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.style.colorScheme = '';
  document.documentElement.classList.remove('theme-switching');
  document.head.innerHTML = '';
});

afterEach(() => vi.unstubAllGlobals());

describe('the theme choice', () => {
  it('reads a stored choice, and ignores anything that is not one', () => {
    expect(readChoice()).toBeNull();

    window.localStorage.setItem(STORAGE_KEY, 'dark');
    expect(readChoice()).toBe('dark');

    window.localStorage.setItem(STORAGE_KEY, 'sepia');
    expect(readChoice()).toBeNull();
  });

  it('survives storage that refuses to be read', () => {
    const getItem = vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('private mode');
    });

    expect(readChoice()).toBeNull();
    getItem.mockRestore();
  });

  it('writes the theme onto the page and keeps the browser chrome in step', () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);

    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(meta.getAttribute('content')).toBe('#0F1E1B');

    applyTheme('light');
    expect(meta.getAttribute('content')).toBe('#F7F3EA');
  });

  it('applies the theme even with no theme-color tag on the page', () => {
    expect(() => applyTheme('dark')).not.toThrow();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('starts from whatever the first paint left on the page', () => {
    document.documentElement.dataset.theme = 'dark';
    stubMatchMedia(false);

    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('dark');
  });

  it('follows the operating system while no choice was made', () => {
    stubMatchMedia(false);
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('light');
  });

  it('switches when the operating system switches', () => {
    const { media, listeners } = stubMatchMedia(false);
    const { result } = renderHook(() => useTheme());

    media.matches = true;
    act(() => listeners.change());
    expect(result.current.theme).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('leaves a choice the visitor made alone when the system switches', () => {
    const { media, listeners } = stubMatchMedia(false);
    window.localStorage.setItem(STORAGE_KEY, 'light');
    const { result } = renderHook(() => useTheme());

    media.matches = true;
    act(() => listeners.change());

    expect(result.current.theme).toBe('light');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
  });

  it('toggles the theme, stores the choice, and animates the switch', () => {
    stubMatchMedia(false);
    document.documentElement.dataset.theme = 'light';
    const { result } = renderHook(() => useTheme());

    act(() => result.current.toggle());

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.classList.contains('theme-switching')).toBe(true);
    expect(result.current.theme).toBe('dark');

    act(() => result.current.toggle());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
  });

  it('does not animate the switch for a visitor who asked for less motion', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    document.documentElement.dataset.theme = 'light';
    const { result } = renderHook(() => useTheme());

    act(() => result.current.toggle());

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('theme-switching')).toBe(false);
  });

  it('changes the theme even when it cannot be remembered', () => {
    stubMatchMedia(false);
    document.documentElement.dataset.theme = 'light';
    const setItem = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('private mode');
    });
    const { result } = renderHook(() => useTheme());

    act(() => result.current.toggle());

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(result.current.theme).toBe('dark');
    setItem.mockRestore();
  });
});

describe('the header hover menus', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('waits before opening on a mouse, and opens when the wait is over', () => {
    const { result } = renderHook(() => useHoverMenu());

    act(() => result.current.handlers.onPointerEnter({ pointerType: 'mouse' }));
    expect(result.current.open).toBe(false);

    act(() => vi.advanceTimersByTime(120));
    expect(result.current.open).toBe(true);
  });

  it('does not open on a tap', () => {
    const { result } = renderHook(() => useHoverMenu());

    act(() => result.current.handlers.onPointerEnter({ pointerType: 'touch' }));
    act(() => vi.advanceTimersByTime(500));

    expect(result.current.open).toBe(false);
  });

  it('waits before closing, so a cursor crossing the gap does not flash it shut', () => {
    const { result } = renderHook(() => useHoverMenu());

    act(() => result.current.openNow());
    act(() => result.current.handlers.onPointerLeave({ pointerType: 'mouse' }));
    expect(result.current.open).toBe(true);

    act(() => vi.advanceTimersByTime(220));
    expect(result.current.open).toBe(false);
  });

  it('cancels a scheduled close when the cursor comes back', () => {
    const { result } = renderHook(() => useHoverMenu());

    act(() => result.current.openNow());
    act(() => result.current.handlers.onPointerLeave({ pointerType: 'mouse' }));
    act(() => result.current.handlers.onPointerEnter({ pointerType: 'mouse' }));
    act(() => vi.advanceTimersByTime(1000));

    expect(result.current.open).toBe(true);
  });

  it('toggles on a click, which is what a phone uses', () => {
    const { result } = renderHook(() => useHoverMenu());

    act(() => result.current.toggle());
    expect(result.current.open).toBe(true);

    act(() => result.current.toggle());
    expect(result.current.open).toBe(false);
  });

  it('opens on keyboard focus, and closes on escape', () => {
    const { result } = renderHook(() => useHoverMenu());
    const stopPropagation = vi.fn();

    act(() =>
      result.current.handlers.onFocusCapture({
        target: { matches: () => true },
      }),
    );
    expect(result.current.open).toBe(true);

    act(() => result.current.handlers.onKeyDown({ key: 'Escape', stopPropagation }));
    expect(result.current.open).toBe(false);
    expect(stopPropagation).toHaveBeenCalled();
  });

  it('opens on focus even when the browser cannot answer whether it is keyboard focus', () => {
    const { result } = renderHook(() => useHoverMenu());

    act(() =>
      result.current.handlers.onFocusCapture({
        target: {
          matches: () => {
            throw new Error('not supported');
          },
        },
      }),
    );

    expect(result.current.open).toBe(true);
  });

  it('does not open on a pointer focus, or the tap would close what focus opened', () => {
    const { result } = renderHook(() => useHoverMenu());

    act(() => result.current.handlers.onFocusCapture({ target: { matches: () => false } }));

    expect(result.current.open).toBe(false);
  });

  it('ignores an escape when it is already closed', () => {
    const { result } = renderHook(() => useHoverMenu());
    const stopPropagation = vi.fn();

    act(() => result.current.handlers.onKeyDown({ key: 'Escape', stopPropagation }));
    expect(stopPropagation).not.toHaveBeenCalled();

    act(() => result.current.handlers.onKeyDown({ key: 'Enter', stopPropagation }));
    expect(stopPropagation).not.toHaveBeenCalled();
  });

  it('closes when focus leaves the whole menu, and stays open when it moves inside it', () => {
    const { result } = renderHook(() => useHoverMenu());
    const inside = document.createElement('button');
    const outside = document.createElement('button');
    result.current.wrapperRef.current = { contains: (node) => node === inside };

    act(() => result.current.openNow());
    act(() => result.current.handlers.onBlurCapture({ relatedTarget: inside }));
    act(() => vi.advanceTimersByTime(500));
    expect(result.current.open).toBe(true);

    act(() => result.current.handlers.onBlurCapture({ relatedTarget: outside }));
    act(() => vi.advanceTimersByTime(220));
    expect(result.current.open).toBe(false);
  });

  it('clears its timers when the menu goes away', () => {
    const { result, unmount } = renderHook(() => useHoverMenu());

    act(() => result.current.handlers.onPointerEnter({ pointerType: 'mouse' }));
    unmount();
    act(() => vi.advanceTimersByTime(500));

    expect(vi.getTimerCount()).toBe(0);
  });
});
