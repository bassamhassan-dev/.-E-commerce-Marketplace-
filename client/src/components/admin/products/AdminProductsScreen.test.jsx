import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/admin', () => ({
  hideProduct: vi.fn(),
  listAdminProducts: vi.fn(),
  listAdminProductsPage: vi.fn(),
  restoreProduct: vi.fn(),
}));
const show = vi.fn();
vi.mock('../../../context/ToastContext', () => ({ useToast: () => ({ show }) }));
const confirm = vi.fn();
vi.mock('../../../stores/confirm', () => ({ useConfirm: () => confirm }));
vi.mock('../../../lib/router', () => ({ navigate: vi.fn() }));
vi.mock('../AdminLayout', () => ({ AdminLayout: ({ children }) => <div>{children}</div> }));

const api = await import('../../../api/admin');
const { navigate } = await import('../../../lib/router');
const { copyFor } = await import('../../../lib/copy');
const { toDigits, moneyFromMinor } = await import('../../../lib/format');
const { adminMessage } = await import('../../../lib/adminError');
const { AdminProductsScreen } = await import('./AdminProductsScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const PRODUCT = (over = {}) => ({
  id: 'p1',
  slug: 'shoe',
  name: { ar: 'حذاء' },
  status: 'published',
  store: { name: 'النور' },
  price: { from: 25000 },
  images: [{ url: 'i.jpg' }],
  variants: [
    { id: 'v1', stock: 3, isActive: true },
    { id: 'v2', stock: 100, isActive: false },
  ],
  ...over,
});
const page = (items, total = items.length) => ({ items, meta: { total } });
const rowOf = (name) => screen.getByText(name).closest('li');

function mount(props = {}) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AdminProductsScreen {...props} />
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe('the admin catalogue', () => {
  it('shows every listing with its price and the stock that is really on sale', async () => {
    api.listAdminProductsPage.mockResolvedValue(page([PRODUCT()]));
    mount();
    await screen.findByText('حذاء');

    expect(api.listAdminProductsPage).toHaveBeenCalledWith('');
    const row = rowOf('حذاء').textContent;
    expect(row).toContain(moneyFromMinor(25000));
    expect(row).toContain(ar('bo.ad.prod.stock', { count: toDigits(3) }));
    expect(row).toContain('النور');
  });

  it('says the page and the catalogue, so a page size cannot pass for a total', async () => {
    api.listAdminProductsPage.mockResolvedValue(page([PRODUCT()], 109));
    mount();

    await screen.findByText('حذاء');
    expect(screen.getByText(ar('bo.ad.prod.count', { shown: 1, total: 109 }))).toBeTruthy();
  });

  it('marks a listing with nothing left to sell', async () => {
    api.listAdminProductsPage.mockResolvedValue(
      page([PRODUCT({ variants: [{ id: 'v1', stock: 0 }] })]),
    );
    mount();
    await screen.findByText('حذاء');

    expect(rowOf('حذاء').textContent).toContain(ar('bo.ad.prod.outOfStock'));
    expect(screen.getByText(ar('bo.ad.prod.outBadge'))).toBeTruthy();
  });

  it('takes a listing down only with a reason the shop can read', async () => {
    const user = userEvent.setup();
    api.listAdminProductsPage.mockResolvedValue(page([PRODUCT()]));
    confirm.mockResolvedValue({ note: 'too short' });
    mount();
    await screen.findByText('حذاء');

    await user.click(screen.getByRole('button', { name: ar('bo.ad.prod.hide') }));

    expect(api.hideProduct).not.toHaveBeenCalled();
    expect(show).toHaveBeenCalledWith(ar('bo.ad.prod.reasonTooShort'));
  });

  it('takes a listing down, and puts it back again', async () => {
    const user = userEvent.setup();
    api.listAdminProductsPage.mockResolvedValue(page([PRODUCT()]));
    api.hideProduct.mockResolvedValue(PRODUCT({ status: 'hidden', hiddenReason: 'صور مش ملكه' }));
    api.restoreProduct.mockResolvedValue(PRODUCT({ status: 'published' }));
    mount();
    await screen.findByText('حذاء');

    confirm.mockResolvedValue({ note: '  صور مش ملكه  ' });
    await user.click(screen.getByRole('button', { name: ar('bo.ad.prod.hide') }));

    expect(confirm.mock.calls[0][0].tone).toBe('danger');
    expect(api.hideProduct).toHaveBeenCalledWith('p1', 'صور مش ملكه');
    expect(
      await screen.findByText(ar('bo.ad.prod.hiddenBecause', { reason: 'صور مش ملكه' })),
    ).toBeTruthy();

    confirm.mockResolvedValue(true);
    await user.click(screen.getByRole('button', { name: ar('bo.ad.prod.restore') }));
    expect(api.restoreProduct).toHaveBeenCalledWith('p1');
  });

  it('writes nothing when the desk backs out', async () => {
    const user = userEvent.setup();
    api.listAdminProductsPage.mockResolvedValue(page([PRODUCT()]));
    confirm.mockResolvedValue(null);
    mount();
    await screen.findByText('حذاء');

    await user.click(screen.getByRole('button', { name: ar('bo.ad.prod.hide') }));

    expect(api.hideProduct).not.toHaveBeenCalled();
  });

  it('opens the public page of a listing', async () => {
    api.listAdminProductsPage.mockResolvedValue(page([PRODUCT()]));
    mount();
    await screen.findByText('حذاء');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.prod.open') }));

    expect(navigate).toHaveBeenCalledWith('/product/shoe');
  });

  it('says the catalogue could not be read', async () => {
    api.listAdminProductsPage.mockRejectedValue(new Error('server down'));
    mount();

    expect(await screen.findByText(adminMessage(new Error('x')))).toBeTruthy();
  });

  it('asks for one state, and offers the empty answer', async () => {
    api.listAdminProductsPage.mockResolvedValue(page([]));
    mount();
    await waitFor(() => expect(api.listAdminProductsPage).toHaveBeenCalledWith(''));

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.prod.hidden') }));

    await waitFor(() =>
      expect(api.listAdminProductsPage).toHaveBeenLastCalledWith('&status=hidden'),
    );
    expect(await screen.findByText(ar('bo.ad.prod.empty'))).toBeTruthy();
  });

  it('reads on until it finds the product a notification named', async () => {
    api.listAdminProductsPage
      .mockResolvedValueOnce(page([PRODUCT({ id: 'a', name: { ar: 'أول' } })]))
      .mockResolvedValueOnce(page([PRODUCT({ id: 'b', name: { ar: 'تاني' } })]))
      .mockResolvedValueOnce(page([PRODUCT({ id: 'target', slug: 'x', name: { ar: 'المطلوب' } })]));
    mount({ focusId: 'target' });

    expect(await screen.findByText('المطلوب')).toBeTruthy();
    expect(api.listAdminProductsPage).toHaveBeenCalledWith('&page=2');
    expect(screen.getAllByRole('listitem')[0].textContent).toContain('المطلوب');
    expect(screen.getByText(ar('bo.ad.prod.focused'))).toBeTruthy();
  });

  it('stops reading pages when the catalogue runs out', async () => {
    api.listAdminProductsPage
      .mockResolvedValueOnce(page([PRODUCT({ id: 'a', name: { ar: 'أول' } })]))
      .mockResolvedValueOnce(page([]));
    mount({ focusId: 'missing' });
    await screen.findByText('أول');

    await waitFor(() => expect(api.listAdminProductsPage).toHaveBeenCalledTimes(2));
    expect(within(screen.getByRole('listitem')).getByText('أول')).toBeTruthy();
  });
});
