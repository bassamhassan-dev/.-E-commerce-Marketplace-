import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/admin', () => ({ loadAdminOrder: vi.fn() }));
vi.mock('../../../api/orders', () => ({ loadGovernorates: vi.fn() }));
vi.mock('../../../lib/router', () => ({ navigate: vi.fn() }));
vi.mock('../AdminLayout', () => ({ AdminLayout: ({ children, action }) => <div>{action}{children}</div> }));
vi.mock('../../orders/StatusTrail', () => ({ StatusTrail: ({ order }) => <div>trail:{order.status}</div> }));

const api = await import('../../../api/admin');
const ordersApi = await import('../../../api/orders');
const { navigate } = await import('../../../lib/router');
const { copyFor } = await import('../../../lib/copy');
const { AdminOrderScreen } = await import('./AdminOrderScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const ORDER = (over = {}) => ({
  id: 'so1',
  number: 'DK-1-A',
  status: 'shipped',
  total: { amount: 125050, currency: 'EGP' },
  createdAt: new Date().toISOString(),
  store: { name: { ar: 'النور' } },
  parentOrder: {
    number: 'DK-1',
    customer: { name: 'منى', email: 'mona@example.com' },
    address: { recipientName: 'منى', phone: '0100', street: 'شارع النصر', building: 12, city: 'الإسكندرية', governorate: 'alex' },
  },
  items: [{ id: 'l1', name: { ar: 'حذاء' }, variantLabel: 'أحمر', quantity: 2, unitPrice: { amount: 62525, currency: 'EGP' } }],
  ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  ordersApi.loadGovernorates.mockResolvedValue([{ code: 'alex', name: { ar: 'الإسكندرية' } }]);
});

describe('one admin order', () => {
  it('shows the shop, the buyer, the parcel lines and the trail', async () => {
    api.loadAdminOrder.mockResolvedValue(ORDER());
    render(<AdminOrderScreen orderId="so1" />);

    expect(await screen.findByText('trail:shipped')).toBeTruthy();
    expect(screen.getByText('mona@example.com')).toBeTruthy();
    expect(screen.getByText(/حذاء/)).toBeTruthy();
    expect(screen.getByText(/أحمر/)).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.ord.lines', { count: 1 }))).toBeTruthy();
  });

  it('turns the governorate slug back into the name the buyer picked', async () => {
    api.loadAdminOrder.mockResolvedValue(ORDER());
    render(<AdminOrderScreen orderId="so1" />);

    const address = await screen.findByText(/شارع النصر/);
    expect(address.textContent).toContain('الإسكندرية');
    expect(address.textContent).not.toContain('alex');
  });

  it('still shows the order when the governorate list cannot be read', async () => {
    api.loadAdminOrder.mockResolvedValue(ORDER());
    ordersApi.loadGovernorates.mockRejectedValue(new Error('down'));
    render(<AdminOrderScreen orderId="so1" />);

    const address = await screen.findByText(/شارع النصر/);
    expect(address.textContent).toContain('alex');
  });

  it('draws no address panel when the order has none', async () => {
    api.loadAdminOrder.mockResolvedValue(ORDER({ parentOrder: { number: 'DK-1', customer: { name: 'منى' } } }));
    render(<AdminOrderScreen orderId="so1" />);
    await screen.findByText('trail:shipped');

    expect(screen.queryByText(ar('bo.ad.ord.address'))).toBeNull();
  });

  it('says the order could not be read, and offers the way back to the list', async () => {
    api.loadAdminOrder.mockRejectedValue(new Error('gone'));
    render(<AdminOrderScreen orderId="so1" />);

    expect(await screen.findByText(ar('bo.ad.ord.loadErrorTitle'))).toBeTruthy();
    expect(screen.getByText('gone')).toBeTruthy();

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.ord.allOrders') }));
    expect(navigate).toHaveBeenCalledWith('/admin/orders');
  });
});
