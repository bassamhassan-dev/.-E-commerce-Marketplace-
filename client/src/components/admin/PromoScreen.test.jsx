import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/admin', () => ({
  listPromos: vi.fn(),
  reorderPromos: vi.fn(),
  setPromoActive: vi.fn(),
}));
const show = vi.fn();
vi.mock('../../context/ToastContext', () => ({ useToast: () => ({ show }) }));
vi.mock('../../lib/router', () => ({ navigate: vi.fn() }));
vi.mock('./AdminLayout', () => ({ AdminLayout: ({ children, action }) => <div>{action}{children}</div> }));

const api = await import('../../api/admin');
const { navigate } = await import('../../lib/router');
const { copyFor } = await import('../../lib/copy');
const { PromoScreen } = await import('./PromoScreen');

const ar = (key) => copyFor('ar', key);
const CARD = (over = {}) => ({
  id: 'p1',
  title: { ar: 'عرض الصيف', en: 'Summer' },
  kicker: { ar: 'خصم', en: 'Sale' },
  placement: 'rail',
  isActive: true,
  startsAt: null,
  endsAt: null,
  ...over,
});

function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PromoScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe('the promo cards', () => {
  it('shows every card with its placement and window', async () => {
    api.listPromos.mockResolvedValue([CARD(), CARD({ id: 'p2', placement: 'merch', title: { ar: 'عرض التاجر' } })]);
    mount();

    expect(await screen.findByText('عرض الصيف')).toBeTruthy();
    expect(screen.getAllByText(ar('bo.ad.pl.rail')).length).toBeGreaterThan(1);
    expect(screen.getAllByText(ar('bo.ad.pl.merch')).length).toBeGreaterThan(1);
    expect(screen.getAllByText(ar('bo.ad.st.always')).length).toBe(2);
  });

  it('narrows to one placement and stops the reordering it cannot honour', async () => {
    api.listPromos.mockResolvedValue([CARD(), CARD({ id: 'p2', placement: 'merch', title: { ar: 'عرض التاجر' } })]);
    mount();
    await screen.findByText('عرض الصيف');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.pl.merch') }));

    expect(screen.queryByText('عرض الصيف')).toBeNull();
    expect(screen.getByText(ar('bo.ad.pl.orderNote'))).toBeTruthy();
    expect(screen.getByRole('button', { name: ar('bo.ad.sort.up') }).disabled).toBe(true);
  });

  it('turns a card off, and tells the storefront the same fact', async () => {
    api.listPromos.mockResolvedValue([CARD()]);
    api.setPromoActive.mockResolvedValue(CARD({ isActive: false }));
    mount();
    await screen.findByText('عرض الصيف');

    await userEvent.setup().click(screen.getByRole('switch'));

    expect(api.setPromoActive).toHaveBeenCalledWith('p1', false);
    expect(show).toHaveBeenCalledWith(ar('bo.ad.pl.offToast'));
  });

  it('sends the whole order when a card is moved down a place', async () => {
    api.listPromos.mockResolvedValue([CARD(), CARD({ id: 'p2', title: { ar: 'التاني' } })]);
    api.reorderPromos.mockResolvedValue([CARD({ id: 'p2' }), CARD()]);
    mount();
    await screen.findByText('عرض الصيف');

    await userEvent.setup().click(screen.getAllByRole('button', { name: ar('bo.ad.sort.down') })[0]);

    expect(api.reorderPromos).toHaveBeenCalledWith(['p2', 'p1']);
  });

  it('moves a card with the keyboard, so the order is not drag-only', async () => {
    api.listPromos.mockResolvedValue([CARD(), CARD({ id: 'p2', title: { ar: 'التاني' } })]);
    api.reorderPromos.mockResolvedValue([]);
    mount();
    await screen.findByText('عرض الصيف');

    fireEvent.keyDown(screen.getAllByRole('button', { name: ar('bo.ad.sort.drag') })[0], { key: 'ArrowDown' });

    expect(api.reorderPromos).toHaveBeenCalledWith(['p2', 'p1']);
  });

  it('puts the order back and says so when the server refuses it', async () => {
    api.listPromos.mockResolvedValue([CARD(), CARD({ id: 'p2', title: { ar: 'التاني' } })]);
    api.reorderPromos.mockRejectedValue(new Error('down'));
    mount();
    await screen.findByText('عرض الصيف');

    await userEvent.setup().click(screen.getAllByRole('button', { name: ar('bo.ad.sort.down') })[0]);

    await waitFor(() => expect(show).toHaveBeenCalled());
    expect(api.listPromos.mock.calls.length).toBeGreaterThan(1);
  });

  it('opens the editor for a card and for a new one', async () => {
    const user = userEvent.setup();
    api.listPromos.mockResolvedValue([CARD()]);
    mount();
    await screen.findByText('عرض الصيف');

    await user.click(screen.getByRole('button', { name: ar('bo.ad.pl.edit') }));
    expect(navigate).toHaveBeenCalledWith('/admin/promos/p1');

    await user.click(screen.getAllByRole('button', { name: new RegExp(ar('bo.ad.pl.new')) })[0]);
    expect(navigate).toHaveBeenCalledWith('/admin/promos/new');
  });

  it('offers the empty state, and says so when the list could not be read', async () => {
    api.listPromos.mockResolvedValue([]);
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <PromoScreen />
      </QueryClientProvider>,
    );

    expect(await screen.findByText(ar('bo.ad.pl.emptyTitle'))).toBeTruthy();
    unmount();

    api.listPromos.mockRejectedValue(new Error('down'));
    mount();
    await waitFor(() => expect(screen.getByText(/مش متوقعة/)).toBeTruthy());
  });
});
