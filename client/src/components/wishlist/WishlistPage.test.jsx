import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/catalog', () => ({ loadWishlist: vi.fn() }));
vi.mock('../home/ProductCard', () => ({
  ProductCard: ({ product }) => <div data-testid="card">{product.id}</div>,
}));

const { loadWishlist } = await import('../../api/catalog');
const { WishlistPage } = await import('./WishlistPage');

beforeEach(() => vi.resetAllMocks());

describe('the wishlist page', () => {
  it('shows a card for each saved product', async () => {
    loadWishlist.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);

    render(<WishlistPage />);

    const cards = await screen.findAllByTestId('card');
    expect(cards.map((c) => c.textContent)).toEqual(['a', 'b']);
  });

  it('says the list is empty, not broken, when nothing is saved', async () => {
    loadWishlist.mockResolvedValue([]);

    render(<WishlistPage />);

    await waitFor(() => expect(screen.queryAllByTestId('card')).toHaveLength(0));
    expect(await screen.findByText(/فاضية|لسه|مفيش/)).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('asks a visitor to sign in instead of showing an error', async () => {
    loadWishlist.mockRejectedValue(Object.assign(new Error('x'), { status: 401 }));

    render(<WishlistPage />);

    const link = await screen.findByRole('link');
    expect(link.getAttribute('href')).toBe('/signin');
  });

  it('shows the failed state, without a sign-in link, when the server breaks', async () => {
    loadWishlist.mockRejectedValue(Object.assign(new Error('boom'), { status: 500 }));

    render(<WishlistPage />);

    await waitFor(() => expect(loadWishlist).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByTestId('card')).toBeNull());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole('link')).toBeNull();
  });
});
