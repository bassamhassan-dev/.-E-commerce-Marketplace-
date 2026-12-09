import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api/search', () => ({ fetchSuggestions: vi.fn() }));

const { fetchSuggestions } = await import('../api/search');
const { useSearchSuggestions } = await import('./useSearchSuggestions');

const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(310); });

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('search suggestions', () => {
  it('asks nothing for one character or for more than the endpoint accepts', async () => {
    const { rerender } = renderHook(({ q }) => useSearchSuggestions(q), { initialProps: { q: 'a' } });
    await settle();
    rerender({ q: 'x'.repeat(61) });
    await settle();

    expect(fetchSuggestions).not.toHaveBeenCalled();
  });

  it('waits for typing to pause, then asks once with the trimmed text', async () => {
    fetchSuggestions.mockResolvedValue({ items: [{ id: 1, title: 'laptop' }], ready: true });
    const { result, rerender } = renderHook(({ q }) => useSearchSuggestions(q), { initialProps: { q: 'la' } });

    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    rerender({ q: ' lap ' });
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(fetchSuggestions).not.toHaveBeenCalled();
    await settle();

    expect(fetchSuggestions).toHaveBeenCalledTimes(1);
    expect(fetchSuggestions).toHaveBeenCalledWith('lap', expect.objectContaining({ signal: expect.anything() }));
    expect(result.current.open).toBe(true);
    expect(result.current.items).toHaveLength(1);
  });

  it('aborts the request in flight when the shopper types again', async () => {
    let signal;
    fetchSuggestions.mockImplementation((_q, options) => {
      signal = options.signal;
      return new Promise(() => {});
    });
    const { rerender } = renderHook(({ q }) => useSearchSuggestions(q), { initialProps: { q: 'lap' } });
    await settle();

    rerender({ q: 'laptop' });

    expect(signal.aborted).toBe(true);
  });

  it('keeps the list closed, without an error, when the request fails', async () => {
    fetchSuggestions.mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useSearchSuggestions('lap'));
    await settle();

    expect(result.current.open).toBe(false);
    expect(result.current.items).toEqual([]);
  });

  it('closes again when the text is cleared', async () => {
    fetchSuggestions.mockResolvedValue({ items: [{ id: 1, title: 'x' }], ready: true });
    const { result, rerender } = renderHook(({ q }) => useSearchSuggestions(q), { initialProps: { q: 'lap' } });
    await settle();
    expect(result.current.open).toBe(true);

    rerender({ q: '' });

    expect(result.current.open).toBe(false);
  });
});
