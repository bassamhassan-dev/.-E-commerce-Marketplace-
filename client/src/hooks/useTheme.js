import { useCallback, useEffect, useState } from 'react';

/**
 * The theme: light (paper) or dark (ink).
 *
 * Three rules, and they all live here:
 *  - a choice the visitor makes is stored and wins from then on;
 *  - with no stored choice, the operating system decides;
 *  - with no stored choice, the page keeps following the operating system
 *    while it is open, so switching the OS at sunset switches the page too.
 *
 * The first paint is not handled here: `index.html` carries a tiny inline
 * script that sets `data-theme` before the stylesheet is applied, so there is
 * never a flash of the wrong theme. This hook only takes over after mount.
 */

const STORAGE_KEY = 'dokkan-theme';
const MEDIA = '(prefers-color-scheme: dark)';

export function readChoice() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  return window.matchMedia(MEDIA).matches ? 'dark' : 'light';
}

/** Writes the theme onto <html> and keeps the browser chrome in step. */
export function applyTheme(theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0F1E1B' : '#F7F3EA');
}

export function useTheme() {
  const [theme, setTheme] = useState(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );

  useEffect(() => {
    const media = window.matchMedia(MEDIA);
    const onChange = () => {
      if (readChoice()) return;
      const next = media.matches ? 'dark' : 'light';
      applyTheme(next);
      setTheme(next);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const toggle = useCallback(() => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    const root = document.documentElement;

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.classList.add('theme-switching');
      window.setTimeout(() => root.classList.remove('theme-switching'), 300);
    }

    applyTheme(next);
    setTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* private mode: the theme still changes, it just will not be remembered */
    }
  }, []);

  return { theme, toggle };
}

export { STORAGE_KEY };
