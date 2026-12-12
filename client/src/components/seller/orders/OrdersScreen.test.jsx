import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/seller', () => ({ loadSellerOrders: vi.fn() }));
vi.mock('../../../lib/router', () => ({ navigate: vi.fn() }));
vi.mock('../SellerLayout', () => ({
  SellerLayout: ({ children, action }) => (
    <div>
      {action}
      {children}
    </div>
  ),
}));

const { loadSellerOrders } = await import('../../../api/seller');
const { navigate } = await import('../../../lib/router');
const { copyFor } = await import('../../../lib/copy');
const { orderStatus } = await import('../../../lib/orderStatus');
const { OrdersScreen } = await import('./OrdersScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const ORDER = (over = {}) => ({
  id: 's1',
  number: 'DK-1-A',
  order: { number: 'DK-1' },
  status: 'pending',
  itemCount: 2,
  total: { amount: 50000, currency: 'EGP' },
  createdAt: new Date().toISOString(),
  shippingAddress: { recipientName: 'منى' },
  ...over,
});

const mount = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <OrdersScreen />
    </QueryClientProvider>,
  );

beforeEach(() => vi.resetAllMocks());

describe('the seller orders list', () => {
  it("lists the shop's orders and opens one", async () => {
    loadSellerOrders.mockResolvedValue({
      orders: [ORDER(), ORDER({ id: 's2', order: { number: 'DK-2' } })],
    });
    mount();

    await userEvent.setup().click(await screen.findByText('DK-2'));

    expect(screen.getByText('DK-1')).toBeTruthy();
    expect(navigate).toHaveBeenCalledWith('/seller/orders/s2');
  });

  it("says the page and the shop's orders, so a page size cannot pass for the total", async () => {
    loadSellerOrders.mockResolvedValue({
      orders: [ORDER()],
      meta: { page: 1, limit: 50, total: 80, pages: 2 },
    });
    mount();

    await screen.findByText('DK-1');
    expect(screen.getByText(ar('bo.count.ordersOf', { shown: 1, total: 80 }))).toBeTruthy();
  });

  it('reaches the older orders, and the count follows to the last page', async () => {
    loadSellerOrders
      .mockResolvedValueOnce({ orders: [ORDER()], meta: { page: 1, pages: 2, total: 2 } })
      .mockResolvedValueOnce({
        orders: [ORDER({ id: 's2', order: { number: 'DK-2' } })],
        meta: { page: 2, pages: 2, total: 2 },
      });
    mount();
    await screen.findByText('DK-1');

    expect(screen.getByText(ar('bo.count.ordersOf', { shown: 1, total: 2 }))).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.more') }));

    expect(await screen.findByText('DK-2')).toBeTruthy();
    expect(loadSellerOrders).toHaveBeenLastCalledWith({ page: 2 });
    expect(screen.getByText(ar('bo.count.ordersOf', { shown: 2, total: 2 }))).toBeTruthy();
    expect(screen.queryByRole('button', { name: ar('bo.more') })).toBeNull();
  });

  it('asks the server for one status when a filter is pressed, and for all otherwise', async () => {
    loadSellerOrders.mockResolvedValue({ orders: [] });
    const user = userEvent.setup();
    mount();
    await waitFor(() => expect(loadSellerOrders).toHaveBeenCalledWith({ page: 1 }));

    await user.click(screen.getByRole('button', { name: orderStatus('shipped').label }));

    await waitFor(() =>
      expect(loadSellerOrders).toHaveBeenCalledWith({ status: 'shipped', page: 1 }),
    );
    expect(await screen.findByText(ar('bo.orders.empty'))).toBeTruthy();
  });

  it('says it could not load, and retries on request', async () => {
    loadSellerOrders.mockRejectedValueOnce(new Error('down'));
    loadSellerOrders.mockResolvedValueOnce({ orders: [ORDER()] });
    const user = userEvent.setup();
    mount();

    expect(await screen.findByText(ar('bo.orders.loadFailed'))).toBeTruthy();
    const retry = screen.getAllByRole('button', { name: ar('bo.orders.refresh') }).at(-1);
    await user.click(retry);

    expect(await screen.findByText('DK-1')).toBeTruthy();
  });
});
