import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const { copyFor } = await import('../../../lib/copy');
const { formatCount, formatMoney } = await import('../../../lib/format');
const { ORDER_FLOW, ORDER_OFF_FLOW, orderStatus } = await import('../../../lib/orderStatus');
const { OrdersByStatus } = await import('./OrdersByStatus');
const { RecentOrdersCard } = await import('./RecentOrdersCard');
const { SellerMoneyCard } = await import('./SellerMoneyCard');
const { StockCard } = await import('./StockCard');
const { TopProductsCard } = await import('./TopProductsCard');

const ar = (key, vars) => copyFor('ar', key, vars);
const money = (amount) => ({ amount, currency: 'EGP' });

describe('where the shop stands with its orders', () => {
  const OVERVIEW = (orders = {}) => ({
    orders: {
      byStatus: { pending: 3, confirmed: 1 },
      total: 4,
      needsAction: { toConfirm: 3, toShip: 1 },
      ...orders,
    },
  });

  it('draws a row per state on the way, with the count', () => {
    render(<OrdersByStatus overview={OVERVIEW()} />);

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(ORDER_FLOW.length);
    expect(rows[0].textContent).toContain(orderStatus(ORDER_FLOW[0]).label);
    expect(rows[0].textContent).toContain(formatCount(3));
    expect(rows[1].textContent).toContain(formatCount(1));
  });

  it('says how many are waiting on the shop out of the total', () => {
    render(<OrdersByStatus overview={OVERVIEW()} />);

    expect(
      screen.getByText(
        ar('bo.dash.ordersMove', {
          waiting: ar('bo.count.waitingMove', { count: 4 }),
          total: ar('bo.count.orders', { count: 4 }),
        }),
      ),
    ).toBeTruthy();
  });

  it('counts the ones that fell off the way separately', () => {
    render(
      <OrdersByStatus
        overview={OVERVIEW({
          byStatus: { pending: 1, cancelled: 2, delivery_failed: 1, returned: 0 },
          needsAction: { toConfirm: 1, toShip: 0 },
        })}
      />,
    );

    expect(
      screen.getByText(
        ar('bo.dash.offFlow', {
          cancelled: formatCount(2),
          failed: formatCount(1),
          returned: formatCount(0),
        }),
      ),
    ).toBeTruthy();
    expect(ORDER_OFF_FLOW.length).toBeGreaterThan(0);
  });

  it('says the shop has no orders rather than drawing an empty list', () => {
    render(
      <OrdersByStatus
        overview={{ orders: { byStatus: {}, total: 0, needsAction: { toConfirm: 0, toShip: 0 } } }}
      />,
    );

    expect(screen.getByText(ar('bo.dash.ordersEmpty'))).toBeTruthy();
    expect(screen.getByText(ar('bo.dash.ordersNone'))).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });
});

describe('what is about to stop selling', () => {
  it('says the shop is well stocked when it is', () => {
    render(<StockCard catalog={{ outOfStock: 0, lowStock: [] }} products={{ published: 5 }} />);

    expect(screen.getByText(ar('bo.dash.stockEmpty'))).toBeTruthy();
  });

  it('counts what has already run out', () => {
    render(<StockCard catalog={{ outOfStock: 2, lowStock: [] }} products={{ published: 5 }} />);

    expect(screen.getByText(ar('bo.count.outShort', { count: 2 }))).toBeTruthy();
  });

  it('names the products that are nearly out, with what is left', () => {
    render(
      <StockCard
        catalog={{ outOfStock: 0, lowStock: [{ id: 'p1', name: { ar: 'حذاء' }, stock: 2 }] }}
        products={{ published: 5 }}
      />,
    );

    expect(screen.getByText('حذاء')).toBeTruthy();
    expect(screen.getByText(ar('bo.dash.stockLeft', { count: 2 }))).toBeTruthy();
  });
});

describe("the shop's money", () => {
  const MONEY = (over = {}) => ({
    owedToSeller: { total: money(500000), orders: 3 },
    disputed: { total: money(0), orders: 0 },
    lastRemittance: null,
    ...over,
  });

  it('names where the money is, not just how much of it there is', () => {
    render(<SellerMoneyCard money={MONEY()} commissionOwed={money(25000)} />);

    expect(screen.getByText(ar('bo.money.owed'))).toBeTruthy();
    expect(screen.getByText(ar('bo.money.disputed'))).toBeTruthy();
    expect(screen.getByText(ar('bo.money.commission'))).toBeTruthy();
    expect(screen.getByText(ar('bo.money.last'))).toBeTruthy();
    expect(screen.getByText(ar('bo.count.collected', { count: 3 }))).toBeTruthy();
    expect(screen.getByText(ar('bo.money.disputedNone'))).toBeTruthy();
    expect(screen.getByText(ar('bo.money.noTransfer'))).toBeTruthy();
  });

  it('says the shop has been paid nothing yet when no order has been collected', () => {
    render(
      <SellerMoneyCard
        money={MONEY({ owedToSeller: { total: money(0), orders: 0 } })}
        commissionOwed={money(0)}
      />,
    );

    expect(screen.getByText(ar('bo.money.owedNone'))).toBeTruthy();
  });

  it('shows the money being argued about, and how many orders hold it', () => {
    render(
      <SellerMoneyCard
        money={MONEY({ disputed: { total: money(30000), orders: 2 } })}
        commissionOwed={money(0)}
      />,
    );

    expect(screen.getByText(ar('bo.count.onHold', { count: 2 }))).toBeTruthy();
    expect(screen.getByText(formatMoney(money(30000)))).toBeTruthy();
  });

  it('says whether the last transfer was matched', () => {
    const { rerender } = render(
      <SellerMoneyCard
        money={MONEY({
          lastRemittance: {
            amount: money(400000),
            status: 'reconciled',
            remittedAt: '2026-03-01T09:00:00Z',
          },
        })}
        commissionOwed={money(0)}
      />,
    );

    expect(screen.getByText(new RegExp(ar('bo.money.matched')))).toBeTruthy();

    rerender(
      <SellerMoneyCard
        money={MONEY({
          lastRemittance: {
            amount: money(400000),
            status: 'pending',
            remittedAt: '2026-03-01T09:00:00Z',
          },
        })}
        commissionOwed={money(0)}
      />,
    );

    expect(screen.getByText(new RegExp(ar('bo.money.awaitingMatch')))).toBeTruthy();
  });
});

describe('the last few orders', () => {
  const ORDER = (over = {}) => ({
    id: 'o1',
    number: 'DK-1001',
    status: ORDER_FLOW[0],
    customer: { ar: 'سارة' },
    items: 2,
    createdAt: '2026-03-04T09:00:00Z',
    total: money(150000),
    ...over,
  });

  it('shows the number, the customer, the pieces and the state', () => {
    render(<RecentOrdersCard orders={[ORDER()]} />);

    const row = screen.getAllByRole('listitem')[0];
    expect(row.textContent).toContain('DK-1001');
    expect(row.textContent).toContain('سارة');
    expect(row.textContent).toContain(ar('bo.dash.pieces', { count: 2 }));
    expect(row.textContent).toContain(orderStatus(ORDER_FLOW[0]).label);
    expect(row.textContent).toContain(formatMoney(money(150000), { compact: true }));
  });

  it('names a customer the server did not name', () => {
    render(<RecentOrdersCard orders={[ORDER({ customer: null })]} />);

    expect(screen.getAllByRole('listitem')[0].textContent).toContain(ar('bo.dash.customer'));
  });

  it('says there is nothing recent yet', () => {
    render(<RecentOrdersCard orders={[]} />);

    expect(screen.getByText(ar('bo.dash.recentEmpty'))).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });
});

describe('what actually moved', () => {
  it('lists the products by unit with what each brought in', () => {
    render(
      <TopProductsCard
        rangeDays={14}
        rows={[
          {
            sku: 'SH-1',
            name: { ar: 'حذاء' },
            quantity: 7,
            value: money(700000),
            image: 'https://res.cloudinary.com/shop/image/upload/v1/p.jpg',
          },
          { sku: 'BL-2', name: { ar: 'حزام' }, quantity: 2, value: money(100000), image: null },
        ]}
      />,
    );

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('حذاء');
    expect(rows[0].textContent).toContain('SH-1');
    expect(rows[0].textContent).toContain(formatCount(7));
    expect(rows[0].querySelector('img').getAttribute('src')).toContain('w_96');
    expect(rows[1].querySelector('img')).toBeNull();
    expect(screen.getByText(ar('bo.dash.topHint', { days: 14 }))).toBeTruthy();
  });

  it('says nothing moved in the period', () => {
    render(<TopProductsCard rangeDays={14} rows={[]} />);

    expect(screen.getByText(ar('bo.dash.topEmpty'))).toBeTruthy();
  });
});
