import { describe, expect, it } from 'vitest';

import { returnableSeller, windowClosesAt } from './returns';

const DAY = 24 * 60 * 60 * 1000;
const delivered = (daysAgo) => ({
  id: 's1',
  status: 'delivered',
  shipment: { deliveredAt: new Date(Date.now() - daysAgo * DAY).toISOString() },
});

describe('the return window', () => {
  it('counts fourteen days from the day the parcel arrived', () => {
    const seller = delivered(2);
    const closes = windowClosesAt(seller);

    expect(closes.getTime() - new Date(seller.shipment.deliveredAt).getTime()).toBe(14 * DAY);
  });

  it('offers the ask while the window is open', () => {
    const gate = returnableSeller(delivered(3));

    expect(gate.canAsk).toBe(true);
    expect(gate.why).toBe(null);
  });

  it('stops offering it once the fourteen days are gone', () => {
    const gate = returnableSeller(delivered(20));

    expect(gate.canAsk).toBe(false);
    expect(gate.why).toBe('closed');
  });

  it('says the parcel has to arrive first', () => {
    const gate = returnableSeller({ id: 's1', status: 'shipped', shipment: {} });

    expect(gate.canAsk).toBe(false);
    expect(gate.why).toBe('not_delivered');
  });

  it('shows the return that already exists instead of the ask', () => {
    const gate = returnableSeller(delivered(1), { id: 'r1', status: 'requested' });

    expect(gate.canAsk).toBe(false);
    expect(gate.why).toBe('already');
  });

  it('has nothing to count from when no delivery date was recorded', () => {
    const gate = returnableSeller({ id: 's1', status: 'delivered', shipment: {} });

    expect(gate.canAsk).toBe(false);
    expect(gate.why).toBe('no_date');
  });
});
