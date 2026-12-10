import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/api', () => ({ request: vi.fn(() => Promise.resolve(null)) }));

import { request } from '../lib/api';
import { apiAnswered, apiIsStarting } from '../lib/api-boot';
import { BOOT_BACKOFF_MS, useStoreBoot } from './useStoreBoot';

/**
 * The shop's own attempts while the API is not up. A visitor who waits is the
 * one we can still serve, so the page asks again without being told, waiting
 * longer each time rather than hammering a booting instance.
 */
beforeEach(() => {
  // Only the shop's own timer: React schedules its work through
  // queueMicrotask, and faking that leaves updates landing outside act.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  apiAnswered();
  request.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  apiAnswered();
});

describe('waiting for the shop to open', () => {
  it('asks again on its own, waiting longer each time, then at the last wait', async () => {
    apiIsStarting();
    const { result } = renderHook(() => useStoreBoot());

    expect(result.current.starting).toBe(true);

    for (const [index, wait] of BOOT_BACKOFF_MS.entries()) {
      await act(async () => vi.advanceTimersByTimeAsync(wait - 1));
      expect(request).toHaveBeenCalledTimes(index);

      await act(async () => vi.advanceTimersByTimeAsync(1));
      expect(request).toHaveBeenCalledTimes(index + 1);
    }

    await act(async () => vi.advanceTimersByTimeAsync(14_999));
    expect(request).toHaveBeenCalledTimes(BOOT_BACKOFF_MS.length);

    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(request).toHaveBeenCalledTimes(BOOT_BACKOFF_MS.length + 1);
  });

  it('asks at once when the visitor presses the button, and starts the waits over', async () => {
    apiIsStarting();
    const { result } = renderHook(() => useStoreBoot());

    await act(async () => vi.advanceTimersByTimeAsync(2000));
    expect(request).toHaveBeenCalledTimes(1);

    await act(async () => result.current.retryNow());
    expect(request).toHaveBeenCalledTimes(2);

    await act(async () => vi.advanceTimersByTimeAsync(1999));
    expect(request).toHaveBeenCalledTimes(2);

    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('stops asking once the API answers', async () => {
    request.mockImplementation(async () => {
      apiAnswered();
      return null;
    });

    apiIsStarting();
    const { result } = renderHook(() => useStoreBoot());
    expect(result.current.starting).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(result.current.starting).toBe(false);

    await act(async () => vi.advanceTimersByTime(60_000));
    expect(request).toHaveBeenCalledTimes(1);
  });
});
