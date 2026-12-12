import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const google = { id: 'client-id', prompt: vi.fn() };
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../lib/router', () => ({ navigate: vi.fn() }));
vi.mock('../../lib/google-identity', () => ({
  get GOOGLE_CLIENT_ID() {
    return google.id;
  },
  promptGoogle: (...args) => google.prompt(...args),
}));
vi.mock('../../lib/api', async () => {
  const actual = await vi.importActual('../../lib/api');
  return { ...actual, request: vi.fn() };
});

const { useAuth } = await import('../../context/AuthContext');
const { navigate } = await import('../../lib/router');
const { ApiError, request } = await import('../../lib/api');
const { copyFor } = await import('../../lib/copy');
const { SignInPage } = await import('./SignInPage');

const ar = (key) => copyFor('ar', key);
const auth = { status: 'anonymous', user: null, signIn: vi.fn(), registerUser: vi.fn(), signInWithGoogle: vi.fn() };

beforeEach(() => {
  vi.resetAllMocks();
  google.id = 'client-id';
  useAuth.mockReturnValue({ ...auth });
});

const email = () => screen.getByLabelText(ar('signin.fieldEmail'));
const password = () => screen.getByLabelText(ar('signin.fieldPassword'), { selector: 'input' });
const submit = (name) => screen.getByRole('button', { name });

describe('signing in', () => {
  it('normalises the email and passes the password through untouched', async () => {
    const user = userEvent.setup();
    const { signIn } = useAuth();
    signIn.mockResolvedValue({});
    render(<SignInPage />);

    await user.type(email(), '  Mona@Shop.CO ');
    await user.type(password(), 'Passw0rdX');
    await user.click(submit(ar('signin.action.signin')));

    expect(signIn).toHaveBeenCalledWith('mona@shop.co', 'Passw0rdX');
  });

  it.each([
    ['not an email', 'Passw0rdX', 'signin.err.emailInvalid'],
    ['a@b.co', 'short1', 'signin.err.passwordShort'],
    ['a@b.co', 'onlyletters', 'signin.err.passwordWeak'],
    ['a@b.co', '12345678', 'signin.err.passwordWeak'],
  ])('refuses %s / %s before asking the server', async (mail, pass, key) => {
    const user = userEvent.setup();
    render(<SignInPage />);

    await user.type(email(), mail);
    await user.type(password(), pass);
    await user.click(submit(ar('signin.action.signin')));

    expect(screen.getByText(ar(key))).toBeTruthy();
    expect(useAuth().signIn).not.toHaveBeenCalled();
  });

  it('says a wrong password in words, never the server English', async () => {
    const user = userEvent.setup();
    useAuth().signIn.mockRejectedValue(new ApiError('Invalid credentials', { status: 401, code: 'INVALID_CREDENTIALS' }));
    render(<SignInPage />);

    await user.type(email(), 'a@b.co');
    await user.type(password(), 'Passw0rdX');
    await user.click(submit(ar('signin.action.signin')));

    expect(await screen.findByText(ar('signin.err.invalidCredentials'))).toBeTruthy();
    expect(screen.queryByText('Invalid credentials')).toBeNull();
  });

  it('can show and hide the password', async () => {
    const user = userEvent.setup();
    render(<SignInPage />);

    expect(password().getAttribute('type')).toBe('password');
    await user.click(screen.getByRole('button', { name: ar('signin.showPassword') }));
    expect(password().getAttribute('type')).toBe('text');
  });
});

describe('registering', () => {
  async function toRegister(user) {
    await user.click(screen.getByRole('button', { name: ar('signin.noAccount') }));
  }

  it('needs a name and a matching confirmation, then creates the account', async () => {
    const user = userEvent.setup();
    useAuth().registerUser.mockResolvedValue({});
    render(<SignInPage />);
    await toRegister(user);

    await user.type(screen.getByLabelText(ar('signin.fieldName')), 'منى');
    await user.type(email(), 'Mona@Shop.co');
    await user.type(password(), 'Passw0rdX');
    await user.type(screen.getByLabelText(ar('signin.fieldConfirm')), 'Passw0rdY');
    await user.click(submit(ar('signin.action.register')));
    expect(screen.getByText(ar('signin.err.confirmMismatch'))).toBeTruthy();
    expect(useAuth().registerUser).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(ar('signin.fieldConfirm')));
    await user.type(screen.getByLabelText(ar('signin.fieldConfirm')), 'Passw0rdX');
    await user.click(submit(ar('signin.action.register')));

    expect(useAuth().registerUser).toHaveBeenCalledWith('منى', 'mona@shop.co', 'Passw0rdX');
  });

  it('refuses a one-letter name', async () => {
    const user = userEvent.setup();
    render(<SignInPage />);
    await toRegister(user);

    await user.type(screen.getByLabelText(ar('signin.fieldName')), 'م');
    await user.type(email(), 'a@b.co');
    await user.type(password(), 'Passw0rdX');
    await user.type(screen.getByLabelText(ar('signin.fieldConfirm')), 'Passw0rdX');
    await user.click(submit(ar('signin.action.register')));

    expect(screen.getByText(ar('signin.err.nameShort'))).toBeTruthy();
  });

  it('says an address already taken in words', async () => {
    const user = userEvent.setup();
    useAuth().registerUser.mockRejectedValue(new ApiError('dup', { status: 409, code: 'EMAIL_ALREADY_REGISTERED' }));
    render(<SignInPage />);
    await toRegister(user);

    await user.type(screen.getByLabelText(ar('signin.fieldName')), 'منى');
    await user.type(email(), 'a@b.co');
    await user.type(password(), 'Passw0rdX');
    await user.type(screen.getByLabelText(ar('signin.fieldConfirm')), 'Passw0rdX');
    await user.click(submit(ar('signin.action.register')));

    expect(await screen.findByText(ar('signin.err.emailRegistered'))).toBeTruthy();
  });
});

describe('a forgotten password', () => {
  it('asks only for the email, sends the reset, and says it was sent', async () => {
    const user = userEvent.setup();
    request.mockResolvedValue({});
    render(<SignInPage />);

    await user.click(screen.getByRole('button', { name: ar('signin.title.forgot') }));
    expect(screen.queryByLabelText(ar('signin.fieldPassword'))).toBeNull();
    await user.type(email(), 'A@B.co');
    await user.click(submit(ar('signin.action.forgot')));

    expect(request).toHaveBeenCalledWith('/api/v1/auth/forgot-password', {
      method: 'POST',
      auth: false,
      body: { email: 'a@b.co' },
    });
    expect(await screen.findByText(ar('signin.resetSent'))).toBeTruthy();
  });
});

describe('Google', () => {
  it('hands the credential to the session', async () => {
    const user = userEvent.setup();
    google.prompt.mockResolvedValue('g-credential');
    useAuth().signInWithGoogle.mockResolvedValue({});
    render(<SignInPage />);

    await user.click(screen.getByRole('button', { name: ar('signin.google') }));

    await waitFor(() => expect(useAuth().signInWithGoogle).toHaveBeenCalledWith('g-credential'));
  });

  it('says it is not set up here when there is no client id', async () => {
    google.id = '';
    const user = userEvent.setup();
    render(<SignInPage />);

    await user.click(screen.getByRole('button', { name: ar('signin.google') }));

    expect(screen.getByText(ar('signin.googleNote'))).toBeTruthy();
    expect(google.prompt).not.toHaveBeenCalled();
  });

  it('does nothing when the visitor closes the Google prompt', async () => {
    const user = userEvent.setup();
    google.prompt.mockResolvedValue(null);
    render(<SignInPage />);

    await user.click(screen.getByRole('button', { name: ar('signin.google') }));

    expect(useAuth().signInWithGoogle).not.toHaveBeenCalled();
  });
});

describe('after signing in', () => {
  it.each([
    ['customer', '/orders', '/orders'],
    ['customer', '/', '/'],
    ['admin', '/', '/admin'],
    ['seller', '/', '/seller'],
    ['admin', '/orders', '/orders'],
    ['customer', '//evil.example', '/'],
    ['customer', 'https://evil.example', '/'],
  ])('sends a %s who asked for %s to %s', (role, next, landing) => {
    useAuth.mockReturnValue({ ...auth, status: 'signed-in', user: { role } });

    render(<SignInPage next={next} />);

    expect(navigate).toHaveBeenCalledWith(landing, { replace: true });
  });
});
