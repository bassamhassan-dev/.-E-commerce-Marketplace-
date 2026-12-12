import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/admin', () => ({
  createCoupon: vi.fn(),
  listCoupons: vi.fn(),
  setCouponActive: vi.fn(),
  updateCoupon: vi.fn(),
}));
const show = vi.fn();
vi.mock('../../context/ToastContext', () => ({ useToast: () => ({ show }) }));
vi.mock('./AdminLayout', () => ({ AdminLayout: ({ children, action }) => <div>{action}{children}</div> }));

const api = await import('../../api/admin');
const { ApiError } = await import('../../lib/api');
const { copyFor } = await import('../../lib/copy');
const { adminMessage } = await import('../../lib/adminError');
const { toDigits } = await import('../../lib/format');
const { CouponScreen } = await import('./CouponScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const DAY = 86_400_000;
const COUPON = (over = {}) => ({
  id: 'c1',
  code: 'SAVE10',
  type: 'percentage',
  value: 10,
  minOrderTotal: { amount: 0, currency: 'EGP' },
  startsAt: new Date(Date.now() - DAY).toISOString(),
  expiresAt: new Date(Date.now() + DAY).toISOString(),
  usageLimit: 50,
  usedCount: 3,
  perUserLimit: 1,
  active: true,
  ...over,
});

function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CouponScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe('the coupon list', () => {
  it('says what each code is doing now, without reading dates', async () => {
    api.listCoupons.mockResolvedValue([
      COUPON({ id: 'a', code: 'LIVE' }),
      COUPON({ id: 'b', code: 'OFF', active: false }),
      COUPON({ id: 'c', code: 'OLD', expiresAt: new Date(Date.now() - DAY).toISOString() }),
      COUPON({ id: 'd', code: 'SOON', startsAt: new Date(Date.now() + DAY).toISOString() }),
    ]);
    mount();
    await screen.findByText('LIVE');

    expect(screen.getByText(ar('bo.ad.cp.live'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.cp.stopped'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.cp.expired'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.cp.notStarted'))).toBeTruthy();
  });

  it('shows a fixed discount in pounds and a percentage as a percentage', async () => {
    api.listCoupons.mockResolvedValue([
      COUPON({ id: 'a', code: 'FIX', type: 'fixed', value: 2500 }),
      COUPON({ id: 'b', code: 'PCT', type: 'percentage', value: 15 }),
    ]);
    mount();
    await screen.findByText('FIX');

    expect(screen.getByText('FIX').closest('li').textContent).toContain(toDigits('25'));
    expect(screen.getByText('PCT').closest('li').textContent).toContain(toDigits('15') + '%');
  });

  it('turns a code off, and off again, from the row itself', async () => {
    api.listCoupons.mockResolvedValue([COUPON()]);
    api.setCouponActive.mockResolvedValue(COUPON({ active: false }));
    mount();
    await screen.findByText('SAVE10');

    await userEvent.setup().click(screen.getByRole('switch'));

    expect(api.setCouponActive).toHaveBeenCalledWith('c1', false);
    expect(await screen.findByText(ar('bo.ad.cp.stopped'))).toBeTruthy();
    expect(show).toHaveBeenCalledWith(ar('bo.ad.cp.turnedOff'));
  });

  it('says the list could not be read', async () => {
    api.listCoupons.mockRejectedValue(new Error('socket closed'));
    mount();

    expect(await screen.findByText(adminMessage(new Error('x')))).toBeTruthy();
    expect(screen.queryByText('socket closed')).toBeNull();
  });

  it('offers the empty state when there are no codes', async () => {
    api.listCoupons.mockResolvedValue([]);
    mount();

    expect(await screen.findByText(ar('bo.ad.cp.emptyTitle'))).toBeTruthy();
  });
});

describe('writing a coupon', () => {
  const open = async (user) => {
    await user.click(screen.getByRole('button', { name: new RegExp(ar('bo.ad.cp.new')) }));
  };

  it('says what is missing on the field, and writes nothing', async () => {
    const user = userEvent.setup();
    api.listCoupons.mockResolvedValue([]);
    mount();
    await open(user);

    await user.click(screen.getByRole('button', { name: ar('bo.ad.cp.save') }));

    expect(api.createCoupon).not.toHaveBeenCalled();
    expect(screen.getByText(ar('bo.ad.cp.codeRequired'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.cp.valueRequired'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.cp.startRequired'))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.cp.endRequired'))).toBeTruthy();
  });

  it('refuses a code that ends before it starts', async () => {
    const user = userEvent.setup();
    api.listCoupons.mockResolvedValue([]);
    mount();
    await open(user);

    await user.type(screen.getByLabelText(ar('bo.ad.cp.code')), 'SAVE10');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.percentLabel')), '10');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.starts')), '2026-05-10');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.ends')), '2026-05-01');
    await user.click(screen.getByRole('button', { name: ar('bo.ad.cp.save') }));

    expect(screen.getByText(ar('bo.ad.cp.endAfterStart'))).toBeTruthy();
    expect(api.createCoupon).not.toHaveBeenCalled();
  });

  it('writes a percentage as a number and the days as the first and last moment', async () => {
    const user = userEvent.setup();
    api.listCoupons.mockResolvedValue([]);
    api.createCoupon.mockResolvedValue(COUPON({ id: 'new', code: 'SAVE10' }));
    mount();
    await open(user);

    await user.type(screen.getByLabelText(ar('bo.ad.cp.code')), ' SAVE10 ');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.percentLabel')), '10');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.minOrder')), '250');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.starts')), '2026-05-01');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.ends')), '2026-05-31');
    await user.click(screen.getByRole('button', { name: ar('bo.ad.cp.save') }));

    const sent = api.createCoupon.mock.calls[0][0];
    expect(sent.code).toBe('SAVE10');
    expect(sent.value).toBe(10);
    expect(sent.minOrderTotal).toBe(25000);
    expect(new Date(sent.startsAt).getHours()).toBe(0);
    expect(new Date(sent.expiresAt).getHours()).toBe(23);
    expect(sent.usageLimit).toBeNull();
    expect(sent.perUserLimit).toBe(1);
    expect(await screen.findByText('SAVE10')).toBeTruthy();
    expect(show).toHaveBeenCalledWith(ar('bo.ad.cp.savedNew'));
  });

  it('writes a fixed discount in piasters from the pounds typed', async () => {
    const user = userEvent.setup();
    api.listCoupons.mockResolvedValue([]);
    api.createCoupon.mockResolvedValue(COUPON({ id: 'new', type: 'fixed', value: 2550 }));
    mount();
    await open(user);

    await user.click(screen.getByRole('button', { name: ar('bo.ad.cp.typeFixed') }));
    await user.type(screen.getByLabelText(ar('bo.ad.cp.code')), 'TEN');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.amountLabel')), '25.5');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.starts')), '2026-05-01');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.ends')), '2026-05-31');
    await user.click(screen.getByRole('button', { name: ar('bo.ad.cp.save') }));

    expect(api.createCoupon.mock.calls[0][0].value).toBe(2550);
  });

  it('opens an existing code in pounds and days, and patches the row it changed', async () => {
    const user = userEvent.setup();
    api.listCoupons.mockResolvedValue([COUPON({ id: 'c1', type: 'fixed', value: 2550 })]);
    api.updateCoupon.mockResolvedValue(COUPON({ id: 'c1', type: 'fixed', value: 3000 }));
    mount();
    await screen.findByText('SAVE10');

    await user.click(screen.getByRole('button', { name: ar('bo.ad.cp.edit') }));
    expect(screen.getByLabelText(ar('bo.ad.cp.amountLabel')).value).toBe('26');
    await user.clear(screen.getByLabelText(ar('bo.ad.cp.amountLabel')));
    await user.type(screen.getByLabelText(ar('bo.ad.cp.amountLabel')), '30');
    await user.click(screen.getByRole('button', { name: ar('bo.ad.cp.save') }));

    expect(api.updateCoupon).toHaveBeenCalledWith('c1', expect.objectContaining({ value: 3000 }));
    expect(show).toHaveBeenCalledWith(ar('bo.ad.cp.savedEdit'));
  });

  it('says a taken code is taken, and keeps the form open', async () => {
    const user = userEvent.setup();
    api.listCoupons.mockResolvedValue([]);
    api.createCoupon.mockRejectedValue(new ApiError('x', { status: 409, code: 'COUPON_CODE_TAKEN' }));
    mount();
    await open(user);

    await user.type(screen.getByLabelText(ar('bo.ad.cp.code')), 'SAVE10');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.percentLabel')), '10');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.starts')), '2026-05-01');
    await user.type(screen.getByLabelText(ar('bo.ad.cp.ends')), '2026-05-31');
    await user.click(screen.getByRole('button', { name: ar('bo.ad.cp.save') }));

    await waitFor(() => expect(show).toHaveBeenCalledWith(ar('bo.ad.cp.codeTaken')));
    expect(screen.getByLabelText(ar('bo.ad.cp.code')).value).toBe('SAVE10');
  });

  it('closes the form without writing anything when cancelled', async () => {
    const user = userEvent.setup();
    api.listCoupons.mockResolvedValue([]);
    mount();
    await open(user);

    await user.click(screen.getByRole('button', { name: ar('bo.ad.cp.cancel') }));

    expect(screen.queryByLabelText(ar('bo.ad.cp.code'))).toBeNull();
    expect(api.createCoupon).not.toHaveBeenCalled();
  });
});
