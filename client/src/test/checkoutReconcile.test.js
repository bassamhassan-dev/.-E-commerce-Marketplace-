import { describe, expect, it, vi } from 'vitest';

import { reconcileCheckout } from '../lib/checkoutReconcile';

const noSleep = () => Promise.resolve();

/**
 * What the screen does while the answer to a checkout is missing. It asks the
 * server about the key it sent; it never posts again.
 */
describe('a checkout answer that never arrived', () => {
  it('answers with the order as soon as the server says the key made one', async () => {
    const order = { id: 'order-1' };
    const lookup = vi.fn().mockResolvedValue(order);

    const result = await reconcileCheckout({
      key: 'a-key-of-mine',
      lookup,
      delays: [10, 10, 10],
      sleep: noSleep,
    });

    expect(result).toEqual({ order, checked: true });
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith('a-key-of-mine');
  });

  it('keeps asking while the order has not been written yet', async () => {
    const order = { id: 'order-2' };
    const lookup = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(order);

    const result = await reconcileCheckout({ key: 'k', lookup, delays: [1, 1, 1], sleep: noSleep });

    expect(result.order).toBe(order);
    expect(lookup).toHaveBeenCalledTimes(3);
  });

  it('says the order really was not placed only when the server said so', async () => {
    const lookup = vi.fn().mockResolvedValue(null);

    const result = await reconcileCheckout({ key: 'k', lookup, delays: [1, 1], sleep: noSleep });

    expect(result).toEqual({ order: null, checked: true });
  });

  it('never claims a failure when it could not reach the server at all', async () => {
    const lookup = vi.fn().mockRejectedValue(new Error('offline'));

    const result = await reconcileCheckout({ key: 'k', lookup, delays: [1, 1], sleep: noSleep });

    expect(result).toEqual({ order: null, checked: false });
  });

  it('takes the newest answer when the server goes quiet after answering', async () => {
    const lookup = vi.fn().mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('offline'));

    const result = await reconcileCheckout({ key: 'k', lookup, delays: [1, 1], sleep: noSleep });

    expect(result.order).toBeNull();
    expect(result.checked).toBe(false);
  });

  it('waits between asks instead of hammering the server', async () => {
    const sleeps = [];
    const lookup = vi.fn().mockResolvedValue(null);

    await reconcileCheckout({
      key: 'k',
      lookup,
      delays: [1500, 3000],
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });

    expect(sleeps).toEqual([1500, 3000]);
  });
});
