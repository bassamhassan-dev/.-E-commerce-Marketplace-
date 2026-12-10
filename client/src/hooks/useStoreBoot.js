import { useCallback, useEffect, useState } from 'react';

import { request } from '../lib/api';
import { useApiStarting } from '../lib/api-boot';

/** The waits between the shop's own attempts. From the last one on, it stays. */
export const BOOT_BACKOFF_MS = [2000, 4000, 8000, 15000];

/**
 * The shop getting itself open.
 *
 * When the API is booting or unreachable, the page says so instead of drawing
 * an empty catalogue, and it keeps asking on its own: two seconds, then four,
 * then eight, then every fifteen until the API answers. The button is for the
 * visitor who would rather not wait for the next turn.
 *
 * The question asked is the cheapest one the API has, `/health`, so a retry
 * costs a round trip and nothing else.
 */
export function useStoreBoot() {
  const starting = useApiStarting();
  const [attempt, setAttempt] = useState(0);

  const probe = useCallback(() => {
    // A successful probe marks the API as answered, which turns `starting` off;
    // a failed one leaves the shop as it is and the next attempt is scheduled.
    request('/health', { auth: false, timeout: 5000 }).catch(() => {});
  }, []);

  const retryNow = useCallback(() => {
    setAttempt(0);
    probe();
  }, [probe]);

  useEffect(() => {
    if (!starting) {
      setAttempt(0);
      return undefined;
    }

    const wait = BOOT_BACKOFF_MS[Math.min(attempt, BOOT_BACKOFF_MS.length - 1)];
    const timer = setTimeout(() => {
      setAttempt((count) => count + 1);
      probe();
    }, wait);

    return () => clearTimeout(timer);
  }, [starting, attempt, probe]);

  return { starting, retryNow };
}
