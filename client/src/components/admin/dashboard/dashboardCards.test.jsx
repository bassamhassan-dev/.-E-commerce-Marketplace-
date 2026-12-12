import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const { copyFor } = await import('../../../lib/copy');
const { formatCount, formatMoney } = await import('../../../lib/format');
const { ORDER_FLOW, ORDER_OFF_FLOW, orderStatus } = await import('../../../lib/orderStatus');
const { ActivityCard } = await import('./ActivityCard');
const { CatalogHealth } = await import('./CatalogHealth');
const { MoneyCard } = await import('./MoneyCard');
const { PipelineCard } = await import('./PipelineCard');
const { TopSellersCard } = await import('./TopSellersCard');
const { attentionItems } = await import('./attentionItems');

const ar = (key, vars) => copyFor('ar', key, vars);
const money = (amount) => ({ amount, currency: 'EGP' });

describe('what the desk should look at first', () => {
  const DASH = (over = {}) => ({
    approvals: { pending: 0, oldestWaitingDays: null },
    returns: { awaiting: 0 },
    orders: { stalePending: 0 },
    totals: { disputed: money(0) },
    catalog: { outOfStock: 0 },
    ...over,
  });

  it('says nothing when nothing is waiting', () => {
    expect(attentionItems(DASH(), ar)).toEqual([]);
  });

  it('puts approvals first, with how long the oldest has waited', () => {
    const items = attentionItems(DASH({ approvals: { pending: 2, oldestWaitingDays: 4 } }), ar);

    expect(items[0].key).toBe('approvals');
    expect(items[0].href).toBe('/admin/applications');
    expect(items[0].title).toBe(ar('bo.ad.att.approvals', { count: 2 }));
    expect(items[0].detail).toBe(ar('bo.ad.att.oldest', { count: 4 }));
  });

  it('leaves the wait out when the server did not measure it', () => {
    const items = attentionItems(DASH({ approvals: { pending: 1, oldestWaitingDays: null } }), ar);

    expect(items[0].detail).toBeNull();
  });

  it('counts money in dispute, parcels that have gone quiet, returns, and stock', () => {
    const items = attentionItems(
      DASH({
        totals: { disputed: money(125050) },
        orders: { stalePending: 3 },
        returns: { awaiting: 2 },
        catalog: { outOfStock: 5 },
      }),
      ar,
    );

    expect(items.map((item) => item.key)).toEqual(['disputed', 'stale', 'returns', 'stock']);
    expect(items[0].count).toBe(formatMoney(money(125050), { compact: true }));
    expect(items[1].href).toBe('/admin/orders');
    expect(items[2].href).toBe('/admin/returns');
    expect(items[3].href).toBe('/admin/products');
  });

  it('stacks all five in the order it costs the marketplace', () => {
    const items = attentionItems(
      DASH({
        approvals: { pending: 1, oldestWaitingDays: 0 },
        totals: { disputed: money(100) },
        orders: { stalePending: 1 },
        returns: { awaiting: 1 },
        catalog: { outOfStock: 1 },
      }),
      ar,
    );

    expect(items.map((item) => item.key)).toEqual([
      'approvals',
      'disputed',
      'stale',
      'returns',
      'stock',
    ]);
  });
});

describe('the money card', () => {
  const TOTALS = (over = {}) => ({
    collected: money(500000),
    collectedOrders: 4,
    withCourier: money(200000),
    disputed: money(0),
    receivable: money(25000),
    revenue: money(15000),
    ...over,
  });

  it('names whose money each row is', () => {
    render(<MoneyCard totals={TOTALS()} />);

    expect(screen.getByText(ar('bo.ad.money.title'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.money.collected'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.money.withCourier'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.money.disputed'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.kpi.receivable'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.money.revenue'))).toBeTruthy();
    expect(screen.getByText(ar('bo.count.orders', { count: 4 }))).toBeTruthy();
  });

  it('says nothing is being argued about when nothing is', () => {
    render(<MoneyCard totals={TOTALS()} />);

    expect(screen.getByText(ar('bo.ad.money.noDispute'))).toBeTruthy();
    expect(screen.queryByText(ar('bo.ad.money.needsReview'))).toBeNull();
  });

  it('asks for a review as soon as there is money in dispute', () => {
    render(<MoneyCard totals={TOTALS({ disputed: money(9000) })} />);

    expect(screen.getByText(ar('bo.ad.money.needsReview'))).toBeTruthy();
    expect(screen.queryByText(ar('bo.ad.money.noDispute'))).toBeNull();
  });
});

describe('where the parcels are', () => {
  const row = (status, count) => ({ status, count, value: money(count * 1000) });

  it('follows the order the states happen in, and leaves out an empty one on the way', () => {
    const pipeline = [row(ORDER_FLOW[0], 2), row(ORDER_FLOW[2], 1)];
    render(<PipelineCard pipeline={pipeline} live={3} stalePending={0} />);

    const labels = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(labels).toHaveLength(2);
    expect(labels[0]).toContain(orderStatus(ORDER_FLOW[0]).label);
    expect(labels[1]).toContain(orderStatus(ORDER_FLOW[2]).label);
    expect(screen.getByText(ar('bo.ad.pipeline.live', { count: 3 }))).toBeTruthy();
  });

  it('shows a cancelled parcel, but only when there is one', () => {
    const quiet = [row(ORDER_FLOW[0], 1), row(ORDER_OFF_FLOW[0], 0)];
    const { rerender } = render(<PipelineCard pipeline={quiet} live={1} stalePending={0} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);

    const noisy = [row(ORDER_FLOW[0], 1), row(ORDER_OFF_FLOW[0], 3)];
    rerender(<PipelineCard pipeline={noisy} live={1} stalePending={0} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getAllByRole('listitem')[1].textContent).toContain(
      orderStatus(ORDER_OFF_FLOW[0]).label,
    );
  });

  it('says the board is empty when nothing has been ordered', () => {
    render(<PipelineCard pipeline={[]} live={0} stalePending={0} />);

    expect(screen.getByText(ar('bo.ad.pipeline.emptyTitle'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.pipeline.none'))).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('flags the parcels that have been sitting too long', () => {
    render(<PipelineCard pipeline={[row(ORDER_FLOW[0], 1)]} live={1} stalePending={2} />);

    expect(
      screen.getByText(ar('bo.ad.pipeline.stale', { count: 2, hours: formatCount(24) })),
    ).toBeTruthy();
  });
});

describe('the catalogue', () => {
  const CATALOG = (over = {}) => ({
    published: 12,
    draft: 3,
    hidden: 1,
    outOfStock: 2,
    lowStock: [],
    ...over,
  });

  it('counts what is for sale and what is not', () => {
    render(<CatalogHealth catalog={CATALOG()} stores={{ active: 4, total: 6 }} />);

    expect(screen.getByText(ar('bo.ad.catalog.published'))).toBeTruthy();
    expect(screen.getByText(formatCount(12))).toBeTruthy();
    expect(screen.getByText(formatCount(3))).toBeTruthy();
    expect(screen.getByText(formatCount(1))).toBeTruthy();
    expect(
      screen.getByText(ar('bo.ad.catalog.shops', { count: 4, total: formatCount(6) })),
    ).toBeTruthy();
  });

  it('names the products that are one order away from disappearing', () => {
    render(
      <CatalogHealth
        catalog={CATALOG({
          lowStock: [
            { id: 'p1', name: { ar: 'حذاء' }, stock: 2 },
            { id: 'p2', slug: 'belt', stock: 0 },
          ],
        })}
        stores={{ active: 1, total: 1 }}
      />,
    );

    expect(screen.getByText('حذاء')).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.catalog.left', { n: formatCount(2) }))).toBeTruthy();
    expect(screen.getByText('belt')).toBeTruthy();
  });

  it('says so when nothing is running out', () => {
    render(<CatalogHealth catalog={CATALOG()} stores={{ active: 1, total: 1 }} />);

    expect(screen.getByText(ar('bo.ad.catalog.lowEmptyTitle'))).toBeTruthy();
  });
});

describe('who is selling', () => {
  it('ranks the shops by value, with the orders beside each one', () => {
    render(
      <TopSellersCard
        rangeDays={14}
        rows={[
          { id: 's1', name: 'النور', value: money(500000), orders: 9 },
          { id: 's2', name: 'الأمانة', value: money(100000), orders: 2 },
        ]}
      />,
    );

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('النور');
    expect(rows[1].textContent).toContain('الأمانة');
    expect(screen.getByText(ar('bo.ad.top.hint', { days: formatCount(14) }))).toBeTruthy();
    expect(screen.getByText(ar('bo.count.orders', { count: 9 }))).toBeTruthy();
  });

  it('names a shop the server did not name', () => {
    render(
      <TopSellersCard rangeDays={7} rows={[{ id: 's1', name: null, value: money(100), orders: 1 }]} />,
    );

    expect(screen.getByText(ar('bo.ad.top.unnamed'))).toBeTruthy();
  });

  it('says the period had no sellers in it', () => {
    render(<TopSellersCard rangeDays={7} rows={[]} />);

    expect(screen.getByText(ar('bo.ad.top.emptyTitle'))).toBeTruthy();
  });
});

describe("the admin's own trail", () => {
  const ROW = (over = {}) => ({
    action: 'store.suspend',
    actor: 'منى',
    at: '2026-03-04T09:00:00Z',
    resourceId: 's1',
    ...over,
  });

  it('reads a known action in the words an admin would use', () => {
    render(<ActivityCard rows={[ROW()]} />);

    expect(screen.getByText('وقف متجر')).toBeTruthy();
    expect(screen.getByText(new RegExp('منى'))).toBeTruthy();
  });

  it('still reads plainly for a code it has never seen', () => {
    render(<ActivityCard rows={[ROW({ action: 'category.reorder' })]} />);

    expect(screen.getByText('رتّب تصنيف')).toBeTruthy();
  });

  it('falls back to the noun it knows when the verb is new', () => {
    render(<ActivityCard rows={[ROW({ action: 'brandWindow.polish' })]} />);

    expect(screen.getByText('إجراء على الشباك')).toBeTruthy();
  });

  it('collapses neighbours that did the same thing into one row with a count', () => {
    render(
      <ActivityCard
        rows={[
          ROW({ resourceId: 'a' }),
          ROW({ resourceId: 'b' }),
          ROW({ resourceId: 'c' }),
          ROW({ action: 'store.reactivate', resourceId: 'd' }),
        ]}
      />,
    );

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('×' + formatCount(3));
    expect(rows[1].textContent).not.toContain('×');
  });

  it('says nothing has been done yet', () => {
    render(<ActivityCard rows={[]} />);

    expect(screen.getByText(ar('bo.ad.activity.emptyTitle'))).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('shows a row with no actor without a dangling separator', () => {
    render(<ActivityCard rows={[ROW({ actor: null })]} />);

    expect(screen.getAllByRole('listitem')[0].textContent).not.toContain('·');
  });
});
