import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../lib/router', () => ({ navigate: vi.fn() }));
vi.mock('./GoogleLinkRow', () => ({ GoogleLinkRow: () => <div>google row</div> }));

const { useAuth } = await import('../../context/AuthContext');
const { navigate } = await import('../../lib/router');
const { copyFor } = await import('../../lib/copy');
const { AccountScreen } = await import('./AccountScreen');

const ar = (key) => copyFor('ar', key);

beforeEach(() => vi.resetAllMocks());

describe('my account', () => {
  it('says it is still reading the session', () => {
    useAuth.mockReturnValue({ status: 'loading', isSignedIn: false, user: null });
    render(<AccountScreen />);

    expect(screen.getByText(ar('account.loading'))).toBeTruthy();
  });

  it('asks a visitor to sign in, and comes back here afterwards', async () => {
    useAuth.mockReturnValue({ status: 'ready', isSignedIn: false, user: null });
    render(<AccountScreen />);

    expect(screen.getByText(ar('account.signInTitle'))).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: ar('account.signIn') }));
    expect(navigate).toHaveBeenCalledWith('/signin?next=/account');
  });

  it('shows the name and the email the account answers to, and the Google row', () => {
    useAuth.mockReturnValue({ status: 'ready', isSignedIn: true, user: { name: 'منى علي', email: 'mona@example.com' } });
    render(<AccountScreen />);

    expect(screen.getByText('منى علي')).toBeTruthy();
    expect(screen.getByText('mona@example.com')).toBeTruthy();
    expect(screen.getByText('google row')).toBeTruthy();
  });

  it('goes back to the store', async () => {
    useAuth.mockReturnValue({ status: 'ready', isSignedIn: true, user: { name: 'منى', email: 'm@e.com' } });
    render(<AccountScreen />);

    await userEvent.setup().click(screen.getByRole('button', { name: ar('account.backToStore') }));

    expect(navigate).toHaveBeenCalledWith('/');
  });
});
