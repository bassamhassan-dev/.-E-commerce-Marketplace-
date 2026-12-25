import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/account', () => ({ loadOrder: vi.fn() }));
vi.mock('../../api/orders', () => ({ cancelOrder: vi.fn() }));
vi.mock('../../api/returns', () => ({ loadReturns: vi.fn(), openReturn: vi.fn() }));
vi.mock('./ReviewBlock', () => ({ ReviewBlock: () => null }));

const { loadOrder } = await import('../../api/account');
const { cancelOrder } = await import('../../api/orders');
const { loadReturns } = await import('../../api/returns');
const { orderMoney } = await import('../../lib/orderStatus');
const { ApiError } = await import('../../lib/api');
const { OrderPage } = await import('./OrderPage');

const money = (amount) => ({ amount, currency: 'EGP' });
const ORDER = (over = {}) => ({
  id: 'o1',
  number: 'DK-1001',
  status: 'pending',
  currency: 'EGP',
  createdAt: '2026-03-04T10:00:00Z',
  grandTotal: money(530),
  contactPhone: '01000000000',
  address: { recipientName: 'منى', street: 'شارع النصر', city: 'الإسكندرية' },
  timeline: [],
  sellers: [
    {
      id: 's1',
      number: 'DK-1001-A',
      status: 'pending',
      store: { name: { ar: 'النور', en: 'Al Nour' } },
      items: [
        {
          sku: 'SKU-1',
          name: { ar: 'سماعة', en: 'Headphones' },
          quantity: 2,
          unitPrice: money(250),
          lineTotal: money(500),
        },
      ],
      shippingFee: money(30),
      total: money(530),
    },
  ],
  ...over,
});

const onBack = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  loadReturns.mockResolvedValue({ returns: [], meta: null });
});

describe('one order', () => {
  it("shows the number, the items, the shipping, the address and the server's total", async () => {
    loadOrder.mockResolvedValue(ORDER());
    render(<OrderPage orderId="o1" onBack={onBack} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'DK-1001' })).toBeTruthy();
    expect(loadOrder).toHaveBeenCalledWith('o1');
    expect(screen.getByText('سماعة')).toBeTruthy();
    expect(screen.getByText('منى')).toBeTruthy();
    expect(screen.getByText(/شارع النصر/)).toBeTruthy();
    expect(screen.getAllByText(orderMoney(money(530))).length).toBeGreaterThan(0);
    expect(screen.getByText('01000000000')).toBeTruthy();
  });

  it('shows the ordered amount for a cancelled order, whose own total reads zero', async () => {
    loadOrder.mockResolvedValue(ORDER({ status: 'cancelled', grandTotal: money(0) }));
    render(<OrderPage orderId="o1" onBack={onBack} />);

    await screen.findByRole('heading', { level: 1, name: 'DK-1001' });
    expect(screen.getAllByText(orderMoney(money(530))).length).toBeGreaterThan(0);
  });

  it('says the order is not on the account, and offers retry and the way back', async () => {
    loadOrder.mockRejectedValueOnce(new Error('not yours'));
    loadOrder.mockResolvedValueOnce(ORDER());
    const user = userEvent.setup();
    render(<OrderPage orderId="o1" onBack={onBack} />);

    expect(await screen.findByText('not yours')).toBeTruthy();
    const [retry, back] = screen.getAllByRole('button');
    await user.click(back);
    expect(onBack).toHaveBeenCalled();

    await user.click(retry);
    expect(await screen.findByRole('heading', { level: 1, name: 'DK-1001' })).toBeTruthy();
  });

  describe('cancelling', () => {
    const open = async (order) => {
      loadOrder.mockResolvedValue(order);
      const user = userEvent.setup();
      render(<OrderPage orderId="o1" onBack={onBack} />);
      await screen.findByRole('heading', { level: 1, name: 'DK-1001' });
      await user.click(screen.getByRole('button', { name: 'إلغاء الطلب' }));
      return user;
    };

    it('asks first, sends the reason, and reloads the order', async () => {
      cancelOrder.mockResolvedValue({});
      const user = await open(ORDER());

      await user.type(screen.getByRole('textbox'), '  غيرت رأيي ');
      await user.click(screen.getByRole('button', { name: 'أكد الإلغاء' }));

      expect(cancelOrder).toHaveBeenCalledWith('o1', 'غيرت رأيي');
      await waitFor(() => expect(loadOrder).toHaveBeenCalledTimes(2));
    });

    it('sends no reason when none was written', async () => {
      cancelOrder.mockResolvedValue({});
      const user = await open(ORDER({ status: 'confirmed' }));

      await user.click(screen.getByRole('button', { name: 'أكد الإلغاء' }));

      expect(cancelOrder).toHaveBeenCalledWith('o1', undefined);
    });

    it('says it is too late when the shop has already started', async () => {
      cancelOrder.mockRejectedValue(
        new ApiError('x', { status: 409, code: 'ORDER_NOT_CANCELLABLE' }),
      );
      const user = await open(ORDER());

      await user.click(screen.getByRole('button', { name: 'أكد الإلغاء' }));

      expect(await screen.findByText(/بدأ يجهّز/)).toBeTruthy();
      expect(loadOrder).toHaveBeenCalledTimes(1);
    });
  });

  it('offers no cancel once the shop is preparing the order', async () => {
    loadOrder.mockResolvedValue(ORDER({ status: 'processing' }));
    render(<OrderPage orderId="o1" onBack={onBack} />);

    await screen.findByRole('heading', { level: 1, name: 'DK-1001' });
    expect(screen.queryByRole('button', { name: 'إلغاء الطلب' })).toBeNull();
  });
});
