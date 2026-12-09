import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../lib/router', () => ({ navigate: vi.fn(), currentUrl: () => '/admin/users?x=1' }));
vi.mock('./auth/SignInPage', () => ({ SignInPage: ({ next }) => <p>sign-in:{next}</p> }));

const { useAuth } = await import('../context/AuthContext');
const { navigate } = await import('../lib/router');
const { AdminGate } = await import('./admin/AdminGate');
const { SellerGate } = await import('./seller/SellerGate');

const GATES = [
  { name: 'AdminGate', Gate: AdminGate, role: 'admin', other: 'seller' },
  { name: 'SellerGate', Gate: SellerGate, role: 'seller', other: 'admin' },
];

beforeEach(() => vi.resetAllMocks());

describe.each(GATES)('$name', ({ Gate, role, other }) => {
  const mount = () => render(<Gate><p>the desk</p></Gate>);

  it('shows only a loading line while the session is being read', () => {
    useAuth.mockReturnValue({ status: 'loading', user: null });
    mount();

    expect(screen.queryByText('the desk')).toBeNull();
    expect(screen.queryByText(/^sign-in/)).toBeNull();
  });

  it('sends a visitor to sign in and back to the page they asked for', () => {
    useAuth.mockReturnValue({ status: 'anonymous', user: null });
    mount();

    expect(screen.getByText('sign-in:/admin/users?x=1')).toBeTruthy();
    expect(screen.queryByText('the desk')).toBeNull();
  });

  it('lets the matching role through', () => {
    useAuth.mockReturnValue({ status: 'signed-in', user: { role } });
    mount();

    expect(screen.getByText('the desk')).toBeTruthy();
  });

  it.each(['customer', other])('keeps a %s out, names the account, and offers a way out', async (wrongRole) => {
    const signOut = vi.fn().mockResolvedValue();
    useAuth.mockReturnValue({ status: 'signed-in', user: { role: wrongRole, email: 'x@y.co' }, signOut });
    const user = userEvent.setup();
    mount();

    expect(screen.queryByText('the desk')).toBeNull();
    expect(screen.getByRole('heading')).toBeTruthy();
    expect(screen.getByText(/x@y\.co/)).toBeTruthy();

    const [toShop, switchAccount] = screen.getAllByRole('button');
    await user.click(toShop);
    expect(navigate).toHaveBeenCalledWith('/');

    await user.click(switchAccount);
    expect(signOut).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/signin?next=' + encodeURIComponent('/admin/users?x=1'));
  });
});
