import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/admin', () => ({
  changeUserRole: vi.fn(),
  deleteUser: vi.fn(),
  listUsers: vi.fn(),
  reactivateUser: vi.fn(),
  suspendUser: vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../context/ToastContext', () => ({ useToast: vi.fn() }));
const confirm = vi.fn();
vi.mock('../../stores/confirm', () => ({ useConfirm: () => confirm }));
vi.mock('./AdminLayout', () => ({ AdminLayout: ({ children }) => <div>{children}</div> }));

const api = await import('../../api/admin');
const { useAuth } = await import('../../context/AuthContext');
const { useToast } = await import('../../context/ToastContext');
const { ApiError } = await import('../../lib/api');
const { adminMessage } = await import('../../lib/adminError');
const { copyFor } = await import('../../lib/copy');
const { UsersScreen } = await import('./UsersScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const show = vi.fn();
const ROWS = [
  { id: 'me', name: 'Admin Me', email: 'me@dokkan.co', role: 'admin', status: 'active' },
  { id: 'u2', name: 'Mona', email: 'mona@x.co', role: 'customer', status: 'active' },
  { id: 'u3', name: 'Karim', email: 'karim@x.co', role: 'seller', status: 'suspended', suspensionReason: 'spam' },
  { id: 'u4', name: 'Gone', email: 'gone@x.co', role: 'customer', status: 'deleted' },
];

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <UsersScreen />
    </QueryClientProvider>,
  );
}
const rowOf = (name) => screen.getByText(name).closest('li');

beforeEach(() => {
  vi.resetAllMocks();
  useAuth.mockReturnValue({ user: { id: 'me' } });
  useToast.mockReturnValue({ show });
  api.listUsers.mockResolvedValue(ROWS);
});

describe('the admin users desk', () => {
  it('lists every account, and filters by state and by name or email', async () => {
    const user = userEvent.setup();
    mount();
    await screen.findByText('Mona');
    expect(screen.getAllByRole('listitem')).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: ar('bo.ad.users.suspended') }));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText(/spam/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: ar('bo.ad.users.all') }));
    await user.type(screen.getByLabelText(ar('bo.ad.users.search')), 'MONA@');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('offers the signed-in admin nothing the server would refuse on their own row', async () => {
    mount();
    await screen.findByText('Mona');
    const mine = within(rowOf('Admin Me'));

    expect(mine.getByRole('combobox').disabled).toBe(true);
    for (const button of mine.getAllByRole('button')) expect(button.disabled).toBe(true);
  });

  it('offers nothing at all on a deleted account', async () => {
    mount();
    await screen.findByText('Mona');
    const gone = within(rowOf('Gone'));

    expect(gone.getByRole('combobox').disabled).toBe(true);
    expect(gone.queryAllByRole('button')).toHaveLength(1);
    expect(gone.getByRole('button').disabled).toBe(true);
  });

  it('changes a role only after the admin confirms, and patches that one row', async () => {
    const user = userEvent.setup();
    confirm.mockResolvedValue(true);
    api.changeUserRole.mockResolvedValue({ ...ROWS[1], role: 'seller' });
    mount();
    await screen.findByText('Mona');

    await user.selectOptions(within(rowOf('Mona')).getByRole('combobox'), 'seller');

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(api.changeUserRole).toHaveBeenCalledWith('u2', 'seller');
    await waitFor(() => expect(within(rowOf('Mona')).getByRole('combobox').value).toBe('seller'));
    expect(show).toHaveBeenCalledWith(ar('bo.ad.users.roleChanged', { role: ar('bo.ad.users.roleSeller') }));
  });

  it('makes no change when the admin backs out of a role change', async () => {
    const user = userEvent.setup();
    confirm.mockResolvedValue(false);
    mount();
    await screen.findByText('Mona');

    await user.selectOptions(within(rowOf('Mona')).getByRole('combobox'), 'admin');

    expect(api.changeUserRole).not.toHaveBeenCalled();
    expect(within(rowOf('Mona')).getByRole('combobox').value).toBe('customer');
  });

  it('marks the role change to admin as dangerous', async () => {
    const user = userEvent.setup();
    confirm.mockResolvedValue(false);
    mount();
    await screen.findByText('Mona');

    await user.selectOptions(within(rowOf('Mona')).getByRole('combobox'), 'admin');

    expect(confirm.mock.calls[0][0].tone).toBe('danger');
  });

  it('suspends with the written reason', async () => {
    const user = userEvent.setup();
    api.suspendUser.mockResolvedValue({ ...ROWS[1], status: 'suspended' });
    mount();
    await screen.findByText('Mona');

    confirm.mockResolvedValueOnce({ note: 'fake reviews' });
    await user.click(within(rowOf('Mona')).getByRole('button', { name: ar('bo.ad.users.suspend') }));
    await waitFor(() => expect(api.suspendUser).toHaveBeenCalledWith('u2', 'fake reviews'));
  });

  it('reactivates without asking', async () => {
    const user = userEvent.setup();
    api.reactivateUser.mockResolvedValue({ ...ROWS[2], status: 'active' });
    mount();
    await screen.findByText('Karim');

    await user.click(within(rowOf('Karim')).getByRole('button', { name: ar('bo.ad.users.activate') }));

    expect(confirm).not.toHaveBeenCalled();
    expect(api.reactivateUser).toHaveBeenCalledWith('u3');
  });

  it('makes the admin type the email back before a delete, and does nothing if declined', async () => {
    const user = userEvent.setup();
    mount();
    await screen.findByText('Mona');

    confirm.mockResolvedValueOnce(false);
    await user.click(within(rowOf('Mona')).getByRole('button', { name: ar('bo.ad.users.delete') }));
    expect(confirm.mock.calls[0][0]).toMatchObject({ requireText: 'mona@x.co', tone: 'danger' });
    expect(api.deleteUser).not.toHaveBeenCalled();

    confirm.mockResolvedValueOnce(true);
    api.deleteUser.mockResolvedValue({ ...ROWS[1], status: 'deleted' });
    await user.click(within(rowOf('Mona')).getByRole('button', { name: ar('bo.ad.users.delete') }));
    await waitFor(() => expect(api.deleteUser).toHaveBeenCalledWith('u2'));
  });

  it.each([
    ['LAST_ADMIN', 'bo.ad.users.lastAdmin'],
    ['USER_HAS_OPEN_ORDERS', 'bo.ad.users.openOrders'],
  ])('says %s in words when the server refuses', async (code, key) => {
    const user = userEvent.setup();
    confirm.mockResolvedValue(true);
    api.deleteUser.mockRejectedValue(new ApiError('x', { status: 409, code }));
    mount();
    await screen.findByText('Mona');

    await user.click(within(rowOf('Mona')).getByRole('button', { name: ar('bo.ad.users.delete') }));

    await waitFor(() => expect(show).toHaveBeenCalledWith(ar(key)));
    expect(within(rowOf('Mona')).getByText('mona@x.co')).toBeTruthy();
  });

  it('shows a load failure instead of an empty desk', async () => {
    const failure = new ApiError('x', { status: 403, code: 'FORBIDDEN' });
    api.listUsers.mockRejectedValue(failure);
    mount();

    expect(await screen.findByText(adminMessage(failure))).toBeTruthy();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
});
