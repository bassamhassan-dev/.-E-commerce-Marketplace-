import { useEffect, useState } from 'react';

const STORAGE_KEY = 'dokkan-flash-deadline';
/** 4h 37m 04s — the window the design shows on first visit. */
const SPAN_MS = ((4 * 60 + 37) * 60 + 4) * 1000;

function readDeadline() {
  try {
    const stored = Number(window.localStorage.getItem(STORAGE_KEY) || 0);
    if (stored && stored > Date.now()) return stored;
    const next = Date.now() + SPAN_MS;
    window.localStorage.setItem(STORAGE_KEY, String(next));
    return next;
  } catch {
    return Date.now() + SPAN_MS;
  }
}

const pad = (value) => String(value).padStart(2, '0');

/**
 * The flash-deal countdown. The deadline is stored, so a reload continues the
 * same window instead of restarting it, and it resets once it has run out.
 */
export function useCountdown() {
  const [deadline] = useState(readDeadline);
  const [left, setLeft] = useState(() => Math.max(0, deadline - Date.now()));

  useEffect(() => {
    const tick = () => {
      const remaining = Math.max(0, deadline - Date.now());
      setLeft(remaining);
      if (remaining === 0) {
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* storage can be blocked; the countdown still works */
        }
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [deadline]);

  const hours = Math.floor(left / 3600000);
  const minutes = Math.floor((left % 3600000) / 60000);
  const seconds = Math.floor((left % 60000) / 1000);

  return {
    label: pad(hours) + ':' + pad(minutes) + ':' + pad(seconds),
    iso: 'PT' + hours + 'H' + minutes + 'M' + seconds + 'S',
    finished: left === 0,
  };
}
