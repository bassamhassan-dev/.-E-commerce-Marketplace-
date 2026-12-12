import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/account', () => ({ loadOrders: vi.fn() }));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../lib/router', () => ({ navigate: vi.fn() }));

const { loadOrders } = await import('../../api/account');
const { useAuth } = await import('../../context/AuthContext');
const { navigate } = await import('../../lib/router');
const { orderMoney } = await import('../../lib/orderStatus');
const { OrdersPage } = await import('./OrdersPage');

const money = (amount) => ({ amount, currency: 'EGP' });
const ORDER = (over = {}) => ({
  id: 'o1',
  number: 'DK-1001',
  status: 'pending',
  createdAt: '2026-03-04T10:00:00Z',
  itemsCount: 2,
  grandTotal: money(500),
  stores: [{ name: { ar: 'النور', en: 'Al Nour' } }],
  ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  useAuth.mockReturnValue({ status: 'signed-in', isSignedIn: true });
});

describe('my orders', () => {
  it('asks a visitor to sign in, without reading any orders', async () => {
    useAuth.mockReturnValue({ status: 'anonymous', isSignedIn: false });
    const user = userEvent.setup();
    render(<OrdersPage />);

    await user.click(screen.getByRole('button'));

    expect(loadOrders).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/signin?next=/orders');
  });

  it('lists the buyer\'s orders with their numbers and totals, and opens one', async () => {
    loadOrders.mockResolvedValue({ orders: [ORDER(), ORDER({ id: 'o2', number: 'DK-1002' })] });
    const user = userEvent.setup();
    render(<OrdersPage />);

    expect(await screen.findByText('DK-1001')).toBeTruthy();
    expect(screen.getByText('DK-1002')).toBeTruthy();
    expect(screen.getAllByText(orderMoney(money(500)))).toHaveLength(2);

    await user.click(screen.getAllByRole('button', { name: /التفاصيل|تفاصيل/ })[0]);
    expect(navigate).toHaveBeenCalledWith('/orders/o1');
  });

  it('shows what a cancelled order was placed with, not the zero it now totals', async () => {
    loadOrders.mockResolvedValue({
      orders: [ORDER({ status: 'cancelled', grandTotal: money(0), itemsCount: 0, orderedTotal: money(750), orderedItemsCount: 3 })],
    });
    render(<OrdersPage />);

    expect(await screen.findByText(orderMoney(money(750)))).toBeTruthy();
    expect(screen.queryByText(orderMoney(money(0)))).toBeNull();
  });

  it('says there are none yet, and offers to start shopping', async () => {
    loadOrders.mockResolvedValue({ orders: [] });
    const user = userEvent.setup();
    render(<OrdersPage />);

    await screen.findByText('مفيش طلبات لسه');
    await user.click(screen.getByRole('button', { name: 'ابدأ من العروض' }));
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('shows the failure and retries on request', async () => {
    loadOrders.mockRejectedValueOnce(new Error('boom'));
    loadOrders.mockResolvedValueOnce({ orders: [ORDER()] });
    const user = userEvent.setup();
    render(<OrdersPage />);

    expect(await screen.findByText('boom')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'جرّب تاني' }));

    expect(await screen.findByText('DK-1001')).toBeTruthy();
    expect(loadOrders).toHaveBeenCalledTimes(2);
  });
});
