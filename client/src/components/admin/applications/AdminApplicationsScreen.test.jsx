import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/admin', () => ({
  approveApplication: vi.fn(),
  listApplications: vi.fn(),
  listApplicationsPage: vi.fn(),
  rejectApplication: vi.fn(),
  requestApplicationInfo: vi.fn(),
}));
const show = vi.fn();
vi.mock('../../../context/ToastContext', () => ({ useToast: () => ({ show }) }));
const confirm = vi.fn();
vi.mock('../../../stores/confirm', () => ({ useConfirm: () => confirm }));
vi.mock('../AdminLayout', () => ({ AdminLayout: ({ children }) => <div>{children}</div> }));

const api = await import('../../../api/admin');
const { copyFor } = await import('../../../lib/copy');
const { AdminApplicationsScreen } = await import('./AdminApplicationsScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const ROW = (over = {}) => ({
  id: 'a1',
  storeName: 'النور',
  status: 'pending',
  storeDescription: 'حاجات بيت',
  seller: { name: 'منى', email: 'mona@example.com' },
  phone: '0100',
  submittedAt: '2026-03-04T10:00:00Z',
  ...over,
});
const page = (items, total = items.length) => ({ items, meta: { total } });
const rowOf = (name) => screen.getByText(name).closest('li');

function mount(props = {}) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AdminApplicationsScreen {...props} />
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe('the shop applications desk', () => {
  it('offers the three decisions only while an application is open', async () => {
    api.listApplicationsPage.mockResolvedValue(
      page([
        ROW({ id: 'a', storeName: 'OPEN', status: 'pending' }),
        ROW({ id: 'b', storeName: 'MORE', status: 'more_information_required' }),
        ROW({ id: 'c', storeName: 'DONE', status: 'approved' }),
        ROW({ id: 'd', storeName: 'NO', status: 'rejected', decisionReason: 'ناقص' }),
      ]),
    );
    mount();
    await screen.findByText('OPEN');

    expect(within(rowOf('OPEN')).getAllByRole('button')).toHaveLength(3);
    expect(within(rowOf('MORE')).getAllByRole('button')).toHaveLength(3);
    expect(within(rowOf('DONE')).queryAllByRole('button')).toHaveLength(0);
    expect(within(rowOf('DONE')).getByText(ar('bo.ad.apps.alreadyApproved'))).toBeTruthy();
    expect(within(rowOf('NO')).getByText(ar('bo.ad.apps.alreadyRejected'))).toBeTruthy();
    expect(within(rowOf('NO')).getByText(/ناقص/)).toBeTruthy();
  });

  it('approves without asking for a reason, and patches the row', async () => {
    api.listApplicationsPage.mockResolvedValue(page([ROW()]));
    api.approveApplication.mockResolvedValue(ROW({ status: 'approved' }));
    confirm.mockResolvedValue({ note: '' });
    mount();
    await screen.findByText('النور');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.apps.approve') }));

    expect(confirm.mock.calls[0][0].tone).toBe('gold');
    expect(api.approveApplication).toHaveBeenCalledWith('a1');
    expect(await screen.findByText(ar('bo.ad.apps.alreadyApproved'))).toBeTruthy();
    expect(show).toHaveBeenCalledWith(
      ar('bo.ad.apps.done', { store: 'النور', decision: ar('bo.ad.apps.approve') }),
    );
  });

  it('refuses a rejection with no words the shop could act on', async () => {
    api.listApplicationsPage.mockResolvedValue(page([ROW()]));
    confirm.mockResolvedValue({ note: 'short' });
    mount();
    await screen.findByText('النور');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.apps.reject') }));

    expect(api.rejectApplication).not.toHaveBeenCalled();
    expect(show).toHaveBeenCalledWith(ar('bo.ad.apps.noteTooShort'));
    expect(screen.getByRole('button', { name: ar('bo.ad.apps.approve') })).toBeTruthy();
  });

  it('sends a rejection with the reason trimmed, and asks for a reason in the question', async () => {
    api.listApplicationsPage.mockResolvedValue(page([ROW()]));
    api.rejectApplication.mockResolvedValue(
      ROW({ status: 'rejected', decisionReason: 'الصور مش واضحة' }),
    );
    confirm.mockResolvedValue({ note: '  الصور مش واضحة  ' });
    mount();
    await screen.findByText('النور');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.apps.reject') }));

    expect(confirm.mock.calls[0][0].tone).toBe('danger');
    expect(confirm.mock.calls[0][0].noteLabel).toBe(ar('bo.ad.apps.reason'));
    expect(api.rejectApplication).toHaveBeenCalledWith('a1', 'الصور مش واضحة');
  });

  it('asks for more information with the message the shop will read', async () => {
    api.listApplicationsPage.mockResolvedValue(page([ROW()]));
    api.requestApplicationInfo.mockResolvedValue(ROW({ status: 'more_information_required' }));
    confirm.mockResolvedValue({ note: 'محتاجين صورة البطاقة' });
    mount();
    await screen.findByText('النور');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.apps.ask') }));

    expect(api.requestApplicationInfo).toHaveBeenCalledWith('a1', 'محتاجين صورة البطاقة');
  });

  it('writes nothing when the desk backs out of the question', async () => {
    api.listApplicationsPage.mockResolvedValue(page([ROW()]));
    confirm.mockResolvedValue(null);
    mount();
    await screen.findByText('النور');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.apps.approve') }));

    expect(api.approveApplication).not.toHaveBeenCalled();
  });

  it('keeps the row and says why when the server refuses the decision', async () => {
    api.listApplicationsPage.mockResolvedValue(page([ROW()]));
    api.approveApplication.mockRejectedValue(new Error('server said no'));
    confirm.mockResolvedValue({ note: '' });
    mount();
    await screen.findByText('النور');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.apps.approve') }));

    await waitFor(() => expect(show).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: ar('bo.ad.apps.approve') })).toBeTruthy();
  });

  it('moves the application a notification is about to the top', async () => {
    api.listApplicationsPage.mockResolvedValue(
      page([ROW({ id: 'a', storeName: 'FIRST' }), ROW({ id: 'b', storeName: 'SECOND' })]),
    );
    mount({ focusId: 'b' });
    await screen.findByText('FIRST');

    expect(screen.getAllByRole('listitem')[0].textContent).toMatch(/SECOND/);
    expect(screen.getByText(ar('bo.ad.apps.focused'))).toBeTruthy();
  });

  it('asks the server for one state when a filter is pressed', async () => {
    api.listApplicationsPage.mockResolvedValue(page([]));
    mount();
    await waitFor(() => expect(api.listApplicationsPage).toHaveBeenCalledWith(''));

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.apps.rejected') }));

    await waitFor(() => expect(api.listApplicationsPage).toHaveBeenCalledWith('&status=rejected'));
    expect(await screen.findByText(ar('bo.ad.apps.empty'))).toBeTruthy();
  });
});
