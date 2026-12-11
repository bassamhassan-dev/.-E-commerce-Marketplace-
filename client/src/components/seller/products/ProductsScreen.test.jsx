import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/seller', () => ({
  loadSellerProducts: vi.fn(),
  publishSellerProduct: vi.fn(),
  setSellerStock: vi.fn(),
  unpublishSellerProduct: vi.fn(),
}));
vi.mock('../../../lib/router', () => ({ navigate: vi.fn() }));
const confirm = vi.fn();
vi.mock('../../../stores/confirm', () => ({ useConfirm: () => confirm }));
vi.mock('../SellerLayout', () => ({
  SellerLayout: ({ children, action }) => (
    <div>
      {action}
      {children}
    </div>
  ),
}));

const api = await import('../../../api/seller');
const { navigate } = await import('../../../lib/router');
const { copyFor } = await import('../../../lib/copy');
const { toDigits } = await import('../../../lib/format');
const { ProductsScreen } = await import('./ProductsScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const PRODUCT = (over = {}) => ({
  id: 'p1',
  name: { ar: 'حذاء رياضي' },
  status: 'published',
  price: { from: 50000, to: 50000 },
  images: [],
  variants: [
    { id: 'v1', sku: 'SH-1', stock: 3, isActive: true },
    { id: 'v2', sku: 'SH-2', stock: 4, isActive: true },
    { id: 'v3', sku: 'SH-3', stock: 100, isActive: false },
  ],
  ...over,
});
const page = (items, total = items.length) => ({ items, meta: { total } });
const rowOf = (name) => screen.getByText(name).closest('li');

beforeEach(() => vi.resetAllMocks());

describe('the seller products list', () => {
  it('says the page and the shop, so a page size cannot pass for the whole shelf', async () => {
    api.loadSellerProducts.mockResolvedValue(page([PRODUCT()], 80));
    render(<ProductsScreen />);
    await screen.findByText('حذاء رياضي');

    expect(screen.getByText(ar('bo.count.productsOf', { shown: 1, total: 80 }))).toBeTruthy();
  });

  it('reaches the rest of the shop, and the count follows it to the end', async () => {
    api.loadSellerProducts
      .mockResolvedValueOnce({ items: [PRODUCT()], meta: { page: 1, pages: 2, total: 2 } })
      .mockResolvedValueOnce({
        items: [PRODUCT({ id: 'p2', name: { ar: 'شنطة' } })],
        meta: { page: 2, pages: 2, total: 2 },
      });
    render(<ProductsScreen />);
    await screen.findByText('حذاء رياضي');

    expect(screen.getByText(ar('bo.count.productsOf', { shown: 1, total: 2 }))).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.more') }));

    expect(await screen.findByText('شنطة')).toBeTruthy();
    expect(api.loadSellerProducts).toHaveBeenLastCalledWith({ page: 2 });
    expect(screen.getByText(ar('bo.count.productsOf', { shown: 2, total: 2 }))).toBeTruthy();
    expect(screen.queryByRole('button', { name: ar('bo.more') })).toBeNull();
  });

  it('counts what is on the shelf from the live options only', async () => {
    api.loadSellerProducts.mockResolvedValue(page([PRODUCT()]));
    render(<ProductsScreen />);
    await screen.findByText('حذاء رياضي');

    expect(api.loadSellerProducts).toHaveBeenCalledWith({ page: 1 });
    expect(rowOf('حذاء رياضي').textContent).toContain(ar('bo.prod.inStock', { n: toDigits('7') }));
  });

  it('says a shelf is empty when every option is out', async () => {
    api.loadSellerProducts.mockResolvedValue(
      page([PRODUCT({ variants: [{ id: 'v1', sku: 'A', stock: 0 }] })]),
    );
    render(<ProductsScreen />);
    await screen.findByText('حذاء رياضي');

    expect(rowOf('حذاء رياضي').textContent).toContain(ar('bo.prod.outOfStock'));
  });

  it('shows a price range when the options differ', async () => {
    api.loadSellerProducts.mockResolvedValue(
      page([PRODUCT({ price: { from: 25000, to: 40000 } })]),
    );
    render(<ProductsScreen />);
    await screen.findByText('حذاء رياضي');

    const line = rowOf('حذاء رياضي').textContent;
    expect(line).toContain(toDigits('250'));
    expect(line).toContain(toDigits('400'));
  });

  it('asks the server for one state, and for the words typed in the search', async () => {
    const user = userEvent.setup();
    api.loadSellerProducts.mockResolvedValue(page([]));
    render(<ProductsScreen />);
    await waitFor(() => expect(api.loadSellerProducts).toHaveBeenCalledWith({ page: 1 }));

    await user.click(screen.getByRole('button', { name: ar('bo.prod.status.draft') }));
    await waitFor(() =>
      expect(api.loadSellerProducts).toHaveBeenLastCalledWith({ status: 'draft', page: 1 }),
    );

    await user.type(screen.getByLabelText(ar('bo.prod.searchAria')), '  حذاء ');
    await user.keyboard('{Enter}');

    await waitFor(() =>
      expect(api.loadSellerProducts).toHaveBeenLastCalledWith({
        status: 'draft',
        q: 'حذاء',
        page: 1,
      }),
    );
  });

  it('says nothing matches, and offers the whole list back', async () => {
    const user = userEvent.setup();
    api.loadSellerProducts.mockResolvedValue(page([]));
    render(<ProductsScreen />);
    await waitFor(() => expect(api.loadSellerProducts).toHaveBeenCalled());

    await user.click(screen.getByRole('button', { name: ar('bo.prod.status.hidden') }));
    expect(await screen.findByText(ar('bo.prod.noMatch'))).toBeTruthy();

    await user.click(screen.getByRole('button', { name: ar('bo.prod.showAll') }));
    await waitFor(() => expect(api.loadSellerProducts).toHaveBeenLastCalledWith({ page: 1 }));
  });

  it('offers the first product when the shop has none at all', async () => {
    api.loadSellerProducts.mockResolvedValue(page([]));
    render(<ProductsScreen />);

    expect(await screen.findByText(ar('bo.prod.empty'))).toBeTruthy();
    await userEvent
      .setup()
      .click(screen.getAllByRole('button', { name: new RegExp(ar('bo.prod.new')) }).at(-1));
    expect(navigate).toHaveBeenCalledWith('/seller/products/new');
  });

  it('asks before taking a live product off the shelf, and does nothing if the shop says no', async () => {
    api.loadSellerProducts.mockResolvedValue(page([PRODUCT()]));
    confirm.mockResolvedValue(false);
    render(<ProductsScreen />);
    await screen.findByText('حذاء رياضي');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.prod.unpublish') }));

    expect(confirm.mock.calls[0][0].consequences).toHaveLength(2);
    expect(api.unpublishSellerProduct).not.toHaveBeenCalled();
  });

  it('takes a product off the shelf, and puts a draft on it, without a question', async () => {
    const user = userEvent.setup();
    api.loadSellerProducts.mockResolvedValue(page([PRODUCT()]));
    api.unpublishSellerProduct.mockResolvedValue(PRODUCT({ status: 'draft' }));
    api.publishSellerProduct.mockResolvedValue(PRODUCT({ status: 'published' }));
    render(<ProductsScreen />);
    await screen.findByText('حذاء رياضي');

    confirm.mockResolvedValue(true);
    await user.click(screen.getByRole('button', { name: ar('bo.prod.unpublish') }));
    expect(api.unpublishSellerProduct).toHaveBeenCalledWith('p1');
    expect(await screen.findByRole('button', { name: ar('bo.prod.publish') })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: ar('bo.prod.publish') }));
    expect(api.publishSellerProduct).toHaveBeenCalledWith('p1');
  });

  it('writes a new stock number for one option, on the row itself', async () => {
    const user = userEvent.setup();
    api.loadSellerProducts.mockResolvedValue(page([PRODUCT()]));
    api.setSellerStock.mockResolvedValue(
      PRODUCT({ variants: [{ id: 'v1', sku: 'SH-1', stock: 9 }] }),
    );
    render(<ProductsScreen />);
    await screen.findByText('حذاء رياضي');

    await user.click(
      screen.getByRole('button', { name: new RegExp(ar('bo.prod.inStock', { n: toDigits('7') })) }),
    );
    const box = screen.getByLabelText(ar('bo.prod.stockAria', { sku: 'SH-1' }));
    await user.clear(box);
    await user.type(box, '9');
    await user.click(
      within(screen.getAllByRole('listitem')[1]).getByRole('button', { name: ar('bo.prod.save') }),
    );

    expect(api.setSellerStock).toHaveBeenCalledWith('p1', 'v1', 9);
    await waitFor(() =>
      expect(screen.getByLabelText(ar('bo.prod.stockAria', { sku: 'SH-1' })).value).toBe('9'),
    );
  });

  it('says the stock did not save, in words', async () => {
    const user = userEvent.setup();
    api.loadSellerProducts.mockResolvedValue(page([PRODUCT()]));
    api.setSellerStock.mockRejectedValue(new Error('socket closed'));
    render(<ProductsScreen />);
    await screen.findByText('حذاء رياضي');

    await user.click(
      screen.getByRole('button', { name: new RegExp(ar('bo.prod.inStock', { n: toDigits('7') })) }),
    );
    await user.click(
      within(screen.getAllByRole('listitem')[1]).getByRole('button', { name: ar('bo.prod.save') }),
    );

    expect(await screen.findByText(ar('bo.prod.inventoryFailed'))).toBeTruthy();
    expect(screen.queryByText('socket closed')).toBeNull();
  });

  it('marks a product the admin removed, with no way to put it back', async () => {
    api.loadSellerProducts.mockResolvedValue(page([PRODUCT({ status: 'hidden' })]));
    render(<ProductsScreen />);
    await screen.findByText('حذاء رياضي');

    expect(screen.getByText(ar('bo.prod.removedByAdmin'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: ar('bo.prod.publish') })).toBeNull();
    expect(screen.queryByRole('button', { name: ar('bo.prod.edit') })).toBeNull();
  });

  it('says the list could not be read', async () => {
    api.loadSellerProducts.mockRejectedValue(new Error('down'));
    render(<ProductsScreen />);

    expect(await screen.findByText(ar('bo.prod.loadFailed'))).toBeTruthy();
    expect(screen.getByText(ar('bo.prod.loadFailedHint'))).toBeTruthy();
  });
});
