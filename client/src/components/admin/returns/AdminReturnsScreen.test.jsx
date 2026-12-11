import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/admin', () => ({
  decideReturnAsAdmin: vi.fn(),
  listAdminReturns: vi.fn(),
  listAdminReturnsPage: vi.fn(),
  verifyReturnRefund: vi.fn(),
}));
vi.mock('../../../context/ToastContext', () => ({ useToast: vi.fn() }));
const confirm = vi.fn();
vi.mock('../../../stores/confirm', () => ({ useConfirm: () => confirm }));
vi.mock('../AdminLayout', () => ({ AdminLayout: ({ children }) => <div>{children}</div> }));

const api = await import('../../../api/admin');
const { useToast } = await import('../../../context/ToastContext');
const { ApiError } = await import('../../../lib/api');
const { adminMessage } = await import('../../../lib/adminError');
const { copyFor } = await import('../../../lib/copy');
const { moneyFromMinor } = await import('../../../lib/format');
const { AdminReturnsScreen } = await import('./AdminReturnsScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const show = vi.fn();
const ROW = (over) => ({
  id: 'r1',
  status: 'escalated',
  reason: 'defective',
  sellerOrder: { number: 'DK-1-A', total: 100000 },
  store: { name: 'النور' },
  requestedAt: '2026-03-04T10:00:00Z',
  ...over,
});

function mount(props = {}) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AdminReturnsScreen {...props} />
    </QueryClientProvider>,
  );
}
const page = (items, total = items.length) => ({ items, meta: { total } });
const rowOf = (n) => screen.getByText(new RegExp(n)).closest('li');

beforeEach(() => {
  vi.resetAllMocks();
  useToast.mockReturnValue({ show });
});

describe('the admin returns desk', () => {
  it("offers a decision only on the states that are the desk's turn", async () => {
    api.listAdminReturnsPage.mockResolvedValue(
      page([
        ROW({ id: 'a', status: 'escalated', sellerOrder: { number: 'ESC-1' } }),
        ROW({
          id: 'b',
          status: 'refund_recorded',
          sellerOrder: { number: 'REF-2' },
          refund: { amount: 50000 },
        }),
        ROW({ id: 'c', status: 'requested', sellerOrder: { number: 'REQ-3' } }),
        ROW({ id: 'd', status: 'refunded', sellerOrder: { number: 'DON-4' } }),
      ]),
    );
    mount();
    await screen.findByText(/ESC-1/);

    expect(within(rowOf('ESC-1')).getAllByRole('button')).toHaveLength(2);
    expect(within(rowOf('REF-2')).getAllByRole('button')).toHaveLength(2);
    expect(within(rowOf('REQ-3')).queryAllByRole('button')).toHaveLength(0);
    expect(within(rowOf('REQ-3')).getByText(ar('bo.ad.ret.waitingShop'))).toBeTruthy();
    expect(within(rowOf('DON-4')).getByText(ar('bo.ad.ret.closed'))).toBeTruthy();
  });

  it('asks the server for one state when a filter is pressed', async () => {
    api.listAdminReturnsPage.mockResolvedValue(page([]));
    mount();
    await waitFor(() => expect(api.listAdminReturnsPage).toHaveBeenCalledWith(''));

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.ret.approved') }));

    await waitFor(() => expect(api.listAdminReturnsPage).toHaveBeenCalledWith('&status=approved'));
  });

  it('approves an appeal only after the desk confirms, with the note, and patches the row', async () => {
    const user = userEvent.setup();
    api.listAdminReturnsPage.mockResolvedValue(page([ROW()]));
    api.decideReturnAsAdmin.mockResolvedValue({ id: 'r1', status: 'approved' });
    confirm.mockResolvedValue({ note: 'photos match' });
    const heard = vi.fn();
    window.addEventListener('dokkan:notifications', heard);
    mount();
    await screen.findByText(/DK-1-A/);

    await user.click(screen.getByRole('button', { name: ar('bo.ad.ret.approve') }));

    expect(confirm.mock.calls[0][0].tone).toBe('gold');
    expect(api.decideReturnAsAdmin).toHaveBeenCalledWith('r1', 'approve', 'photos match');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: ar('bo.ad.ret.approve') })).toBeNull(),
    );
    expect(heard).toHaveBeenCalled();
    window.removeEventListener('dokkan:notifications', heard);
  });

  it('sends nothing when the desk backs out, and marks a rejection as dangerous', async () => {
    const user = userEvent.setup();
    api.listAdminReturnsPage.mockResolvedValue(page([ROW()]));
    confirm.mockResolvedValue(null);
    mount();
    await screen.findByText(/DK-1-A/);

    await user.click(screen.getByRole('button', { name: ar('bo.ad.ret.reject') }));

    expect(confirm.mock.calls[0][0].tone).toBe('danger');
    expect(api.decideReturnAsAdmin).not.toHaveBeenCalled();
  });

  it('puts the refund amount in the question before a refund is verified, and sends the answer', async () => {
    const user = userEvent.setup();
    api.listAdminReturnsPage.mockResolvedValue(
      page([ROW({ status: 'refund_recorded', refund: { amount: 50000, reference: 'TX-9' } })]),
    );
    api.verifyReturnRefund.mockResolvedValue({ id: 'r1', status: 'refunded' });
    confirm.mockResolvedValue({ note: '' });
    mount();
    await screen.findByText('TX-9');

    await user.click(screen.getByRole('button', { name: ar('bo.ad.ret.verifyNo') }));

    expect(confirm.mock.calls[0][0].object).toBe(moneyFromMinor(50000));
    expect(api.verifyReturnRefund).toHaveBeenCalledWith('r1', false, undefined);
  });

  it('says why in words when the server refuses, and keeps the row as it was', async () => {
    const user = userEvent.setup();
    const failure = new ApiError('x', { status: 409, code: 'INVALID_STATE_TRANSITION' });
    api.listAdminReturnsPage.mockResolvedValue(page([ROW()]));
    api.decideReturnAsAdmin.mockRejectedValue(failure);
    confirm.mockResolvedValue({ note: '' });
    mount();
    await screen.findByText(/DK-1-A/);

    await user.click(screen.getByRole('button', { name: ar('bo.ad.ret.approve') }));

    await waitFor(() => expect(show).toHaveBeenCalledWith(adminMessage(failure)));
    expect(screen.getByRole('button', { name: ar('bo.ad.ret.approve') }).disabled).toBe(false);
  });

  it('lists the focused return first', async () => {
    api.listAdminReturnsPage.mockResolvedValue(
      page([
        ROW({ id: 'a', sellerOrder: { number: 'AAA-1' } }),
        ROW({ id: 'b', sellerOrder: { number: 'BBB-2' } }),
      ]),
    );
    mount({ focusId: 'b' });
    await screen.findByText(/AAA-1/);

    const items = screen.getAllByRole('listitem');
    expect(items[0].textContent).toMatch(/BBB-2/);
  });
});
