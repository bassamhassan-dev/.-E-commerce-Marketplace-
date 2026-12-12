import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const confirm = vi.fn();
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../context/CartContext', () => ({ useCart: vi.fn() }));
vi.mock('../../context/ToastContext', () => ({ useToast: () => ({ show: vi.fn() }) }));
vi.mock('../../context/ConfirmContext', () => ({ useConfirm: () => confirm }));
vi.mock('../../hooks/useChatUnread', () => ({ useChatUnread: () => ({ unread: 0 }) }));
vi.mock('../../hooks/useTheme', () => ({ useTheme: () => ({ theme: 'light', toggle: vi.fn() }) }));
vi.mock('../../hooks/useSearchSuggestions', () => ({ useSearchSuggestions: vi.fn() }));
vi.mock('../../lib/site-settings', () => ({ useSiteSettings: () => ({ nav: [{ label: 'الرئيسية', href: '/' }] }) }));
vi.mock('../../lib/router', () => ({ navigate: vi.fn(), currentUrl: () => '/orders?x=1' }));
vi.mock('../notifications/NotificationBell', () => ({ NotificationBell: () => null }));
vi.mock('../search/PhotoSearchPanel', () => ({ PhotoSearchPanel: () => null }));

const { useAuth } = await import('../../context/AuthContext');
const { useCart } = await import('../../context/CartContext');
const { useSearchSuggestions } = await import('../../hooks/useSearchSuggestions');
const { navigate } = await import('../../lib/router');
const { copyFor } = await import('../../lib/copy');
const { Header } = await import('./Header');

const ar = (key) => copyFor('ar', key);
const SUGGESTIONS = [
  { id: 'p', type: 'product', slug: 'puma shoe', title: 'حذاء' },
  { id: 'c', type: 'category', slug: 'shoes', title: 'أحذية' },
  { id: 's', type: 'store', slug: 'al-nour', title: 'النور' },
];

let props;
beforeEach(() => {
  vi.resetAllMocks();
  props = { query: 'ح', onQueryChange: vi.fn(), category: 'all', onCategoryChange: vi.fn(), onOpenCart: vi.fn(), onHome: vi.fn(), onPickStore: vi.fn() };
  useCart.mockReturnValue({ count: 0, pulseKey: 0 });
  useAuth.mockReturnValue({ isSignedIn: false, user: null, signOut: vi.fn() });
  useSearchSuggestions.mockReturnValue({ items: SUGGESTIONS, ready: true, loading: false, open: true });
});

describe('the header search', () => {
  it('opens the product page for a product suggestion, and clears the typed text first', async () => {
    render(<Header {...props} />);

    await userEvent.setup().click(screen.getByText('حذاء'));

    expect(props.onQueryChange).toHaveBeenCalledWith('');
    expect(navigate).toHaveBeenCalledWith('/product/puma%20shoe');
  });

  it('filters by a category suggestion', async () => {
    const user = userEvent.setup();
    render(<Header {...props} />);

    await user.click(screen.getByText('أحذية'));
    expect(props.onCategoryChange).toHaveBeenCalledWith('shoes');
  });

  it('hands a store suggestion to the page', async () => {
    render(<Header {...props} />);

    await userEvent.setup().click(screen.getByText('النور'));

    expect(props.onPickStore).toHaveBeenCalledWith({ slug: 'al-nour', name: 'النور' });
  });

  it('types into the field through the page\'s own query state', async () => {
    useSearchSuggestions.mockReturnValue({ items: [], ready: false, loading: false, open: false });
    render(<Header {...props} query="" />);

    await userEvent.setup().type(screen.getByRole('combobox'), 'ب');

    expect(props.onQueryChange).toHaveBeenCalledWith('ب');
  });
});

describe('the header account', () => {

  it('shows the cart count', () => {
    useCart.mockReturnValue({ count: 3, pulseKey: 0 });
    useSearchSuggestions.mockReturnValue({ items: [], ready: false, loading: false, open: false });
    render(<Header {...props} />);

    expect(screen.getAllByText('٣').length).toBeGreaterThan(0);
  });

  it('sends a visitor to sign in and back to the page they were on', async () => {
    useSearchSuggestions.mockReturnValue({ items: [], ready: false, loading: false, open: false });
    const user = userEvent.setup();
    render(<Header {...props} />);

    fireEvent.click(screen.getByRole('button', { name: ar('header.signIn') }));
    await user.click(screen.getByRole('menuitem', { name: new RegExp(ar('header.signIn')) }));

    expect(navigate).toHaveBeenCalledWith('/signin?next=' + encodeURIComponent('/orders?x=1'));
  });

  it.each([
    ['admin', '/admin'],
    ['seller', '/seller'],
  ])('gives a %s the door to their dashboard', async (role, path) => {
    useSearchSuggestions.mockReturnValue({ items: [], ready: false, loading: false, open: false });
    useAuth.mockReturnValue({ isSignedIn: true, user: { name: 'منى علي', role }, signOut: vi.fn() });
    const user = userEvent.setup();
    render(<Header {...props} />);

    fireEvent.click(screen.getByRole('button', { name: ar('header.accountMenu') }));
    await user.click(screen.getAllByRole('menuitem').find((el) => el.textContent.includes(ar('header.dashboard'))));

    expect(navigate).toHaveBeenCalledWith(path);
  });

  it('offers a customer no dashboard, and asks before signing out', async () => {
    useSearchSuggestions.mockReturnValue({ items: [], ready: false, loading: false, open: false });
    const signOut = vi.fn();
    useAuth.mockReturnValue({ isSignedIn: true, user: { name: 'منى', role: 'customer' }, signOut });
    const user = userEvent.setup();
    render(<Header {...props} />);

    fireEvent.click(screen.getByRole('button', { name: ar('header.accountMenu') }));
    expect(screen.queryByText(ar('header.dashboard'))).toBeNull();

    confirm.mockResolvedValueOnce(false);
    await user.click(screen.getAllByRole('menuitem').at(-1));
    expect(signOut).not.toHaveBeenCalled();

    confirm.mockResolvedValueOnce(true);
    await user.click(screen.getAllByRole('menuitem').at(-1));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
