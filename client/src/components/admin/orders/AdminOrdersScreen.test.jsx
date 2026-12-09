import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/admin', () => ({
  listAdminOrders: vi.fn(),
  listAdminStores: vi.fn(),
}));
vi.mock('../../../lib/router', () => ({ navigate: vi.fn() }));
vi.mock('../AdminLayout', () => ({ AdminLayout: ({ children, action }) => <div>{action}{children}</div> }));

const api = await import('../../../api/admin');
const { navigate } = await import('../../../lib/router');
const { copyFor } = await import('../../../lib/copy');
const { orderStatus } = await import('../../../lib/orderStatus');
const { AdminOrdersScreen } = await import('./AdminOrdersScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const ORDER = (over = {}) => ({
  id: 'so1',
  number: 'DK-1-A',
  status: 'pending',
  total: { amount: 125050, currency: 'EGP' },
  createdAt: new Date().toISOString(),
  store: { id: 'st1', name: { ar: 'النور' } },
  order: { number: 'DK-1', customer: { name: 'منى' } },
  ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  api.listAdminStores.mockResolvedValue([{ id: 'st1', name: { ar: 'النور' } }]);
});

describe('the admin orders desk', () => {
  it('reads the whole ladder first, and says how many orders there are', async () => {
    api.listAdminOrders.mockResolvedValue({ orders: [ORDER()], meta: { total: 41 } });
    render(<AdminOrdersScreen />);

    await screen.findByText('DK-1-A');
    expect(api.listAdminOrders).toHaveBeenCalledWith({ status: '', store: '', limit: 50 });
    expect(screen.getByText(ar('bo.count.orders', { count: 41 }))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.ord.all'))).toBeTruthy();
  });

  it('asks for one state when a filter is pressed, and marks it as pressed', async () => {
    api.listAdminOrders.mockResolvedValue({ orders: [], meta: { total: 0 } });
    render(<AdminOrdersScreen />);
    await waitFor(() => expect(api.listAdminOrders).toHaveBeenCalledTimes(1));

    const chip = screen.getByRole('button', { name: orderStatus('shipped').label });
    await userEvent.setup().click(chip);

    await waitFor(() => expect(api.listAdminOrders).toHaveBeenCalledWith({ status: 'shipped', store: '', limit: 50 }));
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(await screen.findByText(ar('bo.ad.ord.emptyTitle'))).toBeTruthy();
  });

  it('narrows by shop, and still opens without the shop list', async () => {
    const user = userEvent.setup();
    api.listAdminStores.mockRejectedValue(new Error('down'));
    api.listAdminOrders.mockResolvedValue({ orders: [ORDER()], meta: { total: 1 } });
    render(<AdminOrdersScreen />);
    await screen.findByText('DK-1-A');

    expect(screen.getByRole('combobox').options).toHaveLength(1);
    expect(screen.getByRole('combobox').options[0].textContent).toBe(ar('bo.ad.ord.allStores'));
  });

  it('asks for one shop when the admin picks it', async () => {
    api.listAdminOrders.mockResolvedValue({ orders: [ORDER()], meta: { total: 1 } });
    render(<AdminOrdersScreen />);
    await screen.findByText('DK-1-A');
    expect(screen.getByRole('combobox').options).toHaveLength(2);

    await userEvent.setup().selectOptions(screen.getByRole('combobox'), 'st1');

    await waitFor(() => expect(api.listAdminOrders).toHaveBeenLastCalledWith({ status: '', store: 'st1', limit: 50 }));
  });

  it('opens the parcel when its row is pressed', async () => {
    api.listAdminOrders.mockResolvedValue({ orders: [ORDER()], meta: { total: 1 } });
    render(<AdminOrdersScreen />);
    await screen.findByText('DK-1-A');

    await userEvent.setup().click(screen.getByRole('button', { name: /DK-1-A/ }));

    expect(navigate).toHaveBeenCalledWith('/admin/orders/so1');
  });

  it('says the list could not be read, and reads it again on refresh', async () => {
    api.listAdminOrders.mockRejectedValueOnce(new Error('server down'));
    render(<AdminOrdersScreen />);

    expect(await screen.findByText(ar('bo.ad.ord.errorTitle'))).toBeTruthy();
    expect(screen.getByText('server down')).toBeTruthy();

    api.listAdminOrders.mockResolvedValue({ orders: [ORDER()], meta: { total: 1 } });
    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.ord.refresh') }));

    expect(await screen.findByText('DK-1-A')).toBeTruthy();
  });
});
