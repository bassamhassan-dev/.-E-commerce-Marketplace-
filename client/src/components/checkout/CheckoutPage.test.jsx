import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The checkout card, on the two paths that reached a real shopper: a refusal
 * said in words, and an answer that never came.
 *
 * What is pinned here is what the card says. A raw copy key once sat above the
 * confirm button (`checkout.err.timeout`) after an order that had actually been
 * placed, so every case below ends by checking that no key-shaped string is on
 * the screen at all.
 */

vi.mock('../../api/orders', () => ({
  createAddress: vi.fn(),
  loadAddresses: vi.fn(),
  loadGovernorates: vi.fn(),
  lookupOrderByKey: vi.fn(),
  placeOrder: vi.fn(),
  quoteCart: vi.fn(),
  quoteCoupon: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ status: 'signed-in' }),
}));

vi.mock('../../context/CartContext', () => {
  const cart = {
    items: [{ id: 'line-1' }],
    summary: { itemCount: 1 },
    loading: false,
    reset: vi.fn(),
    refresh: vi.fn(),
  };

  return { useCart: () => cart, __cart: cart };
});

vi.mock('../../context/ToastContext', () => {
  const show = vi.fn();

  return { useToast: () => ({ show }), __show: show };
});

vi.mock('../../lib/router', () => ({ navigate: vi.fn(), currentUrl: () => '/' }));

vi.mock('../../lib/checkoutReconcile', () => ({ reconcileCheckout: vi.fn() }));

const orders = await import('../../api/orders');
const { navigate } = await import('../../lib/router');
const { reconcileCheckout } = await import('../../lib/checkoutReconcile');
const { __cart } = await import('../../context/CartContext');
const { __show } = await import('../../context/ToastContext');
const { checkout } = await import('../../lib/copy/checkout');
const { CheckoutPage } = await import('./CheckoutPage');

const ADDRESS = {
  id: 'addr-1',
  isDefault: true,
  recipientName: 'Bassam Hassan',
  phone: '01012345678',
  governorate: 'alexandria',
  city: 'Sidi Gaber',
  street: 'El Geish Road 12',
};

const QUOTE = {
  governorate: 'alexandria',
  itemCount: 1,
  subtotal: { amount: 890_000, currency: 'EGP' },
  shippingTotal: { amount: 6_000, currency: 'EGP' },
  taxMinor: { amount: 0, currency: 'EGP' },
  discount: { amount: 0, currency: 'EGP' },
  grandTotal: { amount: 896_000, currency: 'EGP' },
  coupon: null,
  couponError: null,
  stores: [],
  unavailable: [],
};

/** Nothing that reads like a copy key may be on the card. */
function expectNoKeyOnScreen() {
  expect(document.body.textContent).not.toMatch(/[a-z]+\.[a-z]+\.[a-z]+/);
}

async function openAndConfirm() {
  const user = userEvent.setup();

  render(<CheckoutPage />);

  const button = await screen.findByRole('button', { name: 'تأكيد الطلب' });
  await waitFor(() => expect(button.disabled).toBe(false));
  await user.click(button);

  return { user, button };
}

beforeEach(() => {
  vi.clearAllMocks();

  orders.loadAddresses.mockResolvedValue([ADDRESS]);
  orders.loadGovernorates.mockResolvedValue([
    { code: 'alexandria', name: { ar: 'الإسكندرية', en: 'Alexandria' } },
  ]);
  orders.quoteCart.mockResolvedValue(QUOTE);
});

describe('the checkout card', () => {
  it('asks the server about a lost answer, and the order that comes back is the success', async () => {
    let settle;
    orders.placeOrder.mockRejectedValue({ code: 'TIMEOUT', status: 0 });
    reconcileCheckout.mockReturnValue(
      new Promise((resolve) => {
        settle = resolve;
      }),
    );

    await openAndConfirm();

    // While it is asking, the card says what it is doing, in words, and shows
    // nothing red: the order is not known to have failed.
    expect(await screen.findByText('بنتأكد من الطلب…')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('بنسأل السيرفر');
    expect(screen.queryByRole('alert')).toBeNull();
    expectNoKeyOnScreen();

    // It asks about the key the checkout was sent with, not a new one.
    const sentKey = orders.placeOrder.mock.calls[0][0].idempotencyKey;
    expect(reconcileCheckout).toHaveBeenCalledWith(expect.objectContaining({ key: sentKey }));

    settle({ order: { id: 'order-9' }, checked: true });

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/orders/order-9'));
    expect(__cart.reset).toHaveBeenCalled();
    expect(__show).toHaveBeenCalledWith(checkout['checkout.placed'].ar);
    expect(screen.queryByRole('alert')).toBeNull();
    expectNoKeyOnScreen();
  });

  it('says the order was not placed only when the server answered that it made none', async () => {
    orders.placeOrder.mockRejectedValue({ code: 'TIMEOUT', status: 0 });
    reconcileCheckout.mockResolvedValue({ order: null, checked: true });

    await openAndConfirm();

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toBe(checkout['checkout.err.notPlaced'].ar);
    expect(navigate).not.toHaveBeenCalled();
    expectNoKeyOnScreen();
  });

  it('never claims the order failed when it could not ask the server at all', async () => {
    orders.placeOrder.mockRejectedValue({ code: 'NETWORK', status: 0 });
    reconcileCheckout.mockResolvedValue({ order: null, checked: false });

    await openAndConfirm();

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toBe(checkout['checkout.err.unconfirmed'].ar);
    expect(alert.textContent).not.toBe(checkout['checkout.err.notPlaced'].ar);
    expectNoKeyOnScreen();
  });

  it('says an ordinary refusal in Arabic, and never the key', async () => {
    orders.placeOrder.mockRejectedValue({ code: 'OUT_OF_STOCK', status: 409 });

    await openAndConfirm();

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toBe(checkout['checkout.err.outOfStock'].ar);
    expect(reconcileCheckout).not.toHaveBeenCalled();
    expectNoKeyOnScreen();
  });

  it('names the store each group of lines belongs to', async () => {
    const line = (productId, variantId, name, price) => ({
      productId,
      variantId,
      name: { ar: name, en: name },
      quantity: 1,
      lineTotal: { amount: price, currency: 'EGP' },
      unitPrice: { amount: price, currency: 'EGP' },
    });

    orders.quoteCart.mockResolvedValue({
      ...QUOTE,
      stores: [
        {
          store: { id: 'store-1', name: 'متجر النور', slug: 'noor' },
          subtotal: { amount: 100_000, currency: 'EGP' },
          shippingFee: { amount: 5_000, currency: 'EGP' },
          deliveryDays: 3,
          items: [line('p-1', 'v-1', 'لمبة مكتب', 100_000)],
        },
        {
          store: { id: 'store-2', name: 'دار الجمال', slug: 'beauty' },
          subtotal: { amount: 50_000, currency: 'EGP' },
          shippingFee: { amount: 5_000, currency: 'EGP' },
          deliveryDays: 2,
          items: [line('p-2', 'v-2', 'كريم', 50_000)],
        },
      ],
    });

    render(<CheckoutPage />);

    /* Each name sits with its own lines, and no group falls back to the generic
       name that made two sellers look like one. */
    expect(await screen.findByText('متجر النور')).toBeTruthy();
    expect(screen.getByText('دار الجمال')).toBeTruthy();
    expect(screen.queryByText(checkout['checkout.storeFallback'].ar)).toBeNull();
  });

  it('sends the same key when the buyer presses again, so the server cannot make two orders', async () => {
    orders.placeOrder.mockRejectedValue({ code: 'OUT_OF_STOCK', status: 409 });

    const { user, button } = await openAndConfirm();
    await screen.findByRole('alert');
    await waitFor(() => expect(button.disabled).toBe(false));

    await user.click(button);
    await waitFor(() => expect(orders.placeOrder).toHaveBeenCalledTimes(2));

    const [first, second] = orders.placeOrder.mock.calls;

    expect(second[0].idempotencyKey).toBe(first[0].idempotencyKey);
    expectNoKeyOnScreen();
  });
});
