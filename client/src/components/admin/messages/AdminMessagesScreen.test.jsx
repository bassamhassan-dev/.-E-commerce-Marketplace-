import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/admin', () => ({
  listAdminMessages: vi.fn(),
  listAdminReviews: vi.fn(),
  updateAdminMessage: vi.fn(),
  updateAdminReview: vi.fn(),
}));
vi.mock('../AdminLayout', () => ({ AdminLayout: ({ children, action }) => <div>{action}{children}</div> }));

const api = await import('../../../api/admin');
const { copyFor } = await import('../../../lib/copy');
const { toDigits } = await import('../../../lib/format');
const { AdminMessagesScreen } = await import('./AdminMessagesScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const MESSAGE = (over = {}) => ({
  id: 'm1',
  type: 'complaint',
  name: 'منى',
  email: 'mona@example.com',
  message: 'الطلب وصل متأخر',
  page: '/orders',
  status: 'new',
  createdAt: new Date().toISOString(),
  ...over,
});
const REVIEW = (over = {}) => ({
  id: 'rv1',
  rating: 4,
  author: 'منى',
  orderNumber: 'DK-1',
  comment: 'حلو',
  status: 'published',
  storeNames: ['النور'],
  products: ['حذاء'],
  createdAt: new Date().toISOString(),
  ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  api.listAdminMessages.mockResolvedValue([]);
});

describe('the admin messages desk', () => {
  it('lists what people wrote, with its type and state', async () => {
    api.listAdminMessages.mockResolvedValue([MESSAGE(), MESSAGE({ id: 'm2', type: 'suggestion', status: 'resolved', page: null, message: 'يا ريت تقبلوا فودافون كاش' })]);
    render(<AdminMessagesScreen />);

    expect(await screen.findByText('الطلب وصل متأخر')).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.msg.typeComplaint'))).toBeTruthy();
    expect(screen.getByText('يا ريت تقبلوا فودافون كاش')).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.msg.typeSuggestion'))).toBeTruthy();
    expect(screen.getAllByText(ar('bo.ad.msg.statusResolved')).length).toBeGreaterThan(0);
  });

  it('marks a new message read, and cannot mark a resolved one resolved twice', async () => {
    api.listAdminMessages.mockResolvedValue([MESSAGE(), MESSAGE({ id: 'm2', status: 'resolved', message: 'تاني' })]);
    api.updateAdminMessage.mockResolvedValue(MESSAGE({ status: 'read' }));
    render(<AdminMessagesScreen />);
    await screen.findByText('الطلب وصل متأخر');

    const [markRead, markResolved] = screen.getAllByRole('button', { name: ar('bo.ad.msg.markRead') });
    await userEvent.setup().click(markRead);

    expect(api.updateAdminMessage).toHaveBeenCalledWith('m1', { status: 'read' });
    expect((await screen.findAllByText(ar('bo.ad.msg.statusRead'))).length).toBeGreaterThan(0);
    expect(markRead.disabled).toBe(true);
    expect(markResolved.disabled).toBe(true);
  });

  it('resolves a message', async () => {
    api.listAdminMessages.mockResolvedValue([MESSAGE()]);
    api.updateAdminMessage.mockResolvedValue(MESSAGE({ status: 'resolved' }));
    render(<AdminMessagesScreen />);
    await screen.findByText('الطلب وصل متأخر');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.msg.markResolved') }));

    expect(api.updateAdminMessage).toHaveBeenCalledWith('m1', { status: 'resolved' });
  });

  it('asks for suggestions only on the suggestions tab', async () => {
    api.listAdminMessages.mockResolvedValue([]);
    render(<AdminMessagesScreen />);
    await waitFor(() => expect(api.listAdminMessages).toHaveBeenCalledWith({ limit: 50 }));

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.msg.tabSuggestions') }));

    await waitFor(() => expect(api.listAdminMessages).toHaveBeenLastCalledWith({ limit: 50, type: 'suggestion' }));
    expect(await screen.findByText(ar('bo.ad.msg.emptyTitle'))).toBeTruthy();
  });

  it('shows reviews on their own tab, with the stars and what they are about', async () => {
    api.listAdminReviews.mockResolvedValue([REVIEW()]);
    render(<AdminMessagesScreen />);

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.msg.tabReviews') }));

    expect(await screen.findByText('حلو')).toBeTruthy();
    expect(api.listAdminReviews).toHaveBeenCalledWith({ limit: 50 });
    expect(screen.getByLabelText(ar('bo.ad.msg.ratingAria', { n: toDigits('4') }))).toBeTruthy();
    expect(screen.getByText(/النور/)).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.msg.visible'))).toBeTruthy();
  });

  it('hides a review only with a reason, and puts it back again', async () => {
    const user = userEvent.setup();
    api.listAdminReviews.mockResolvedValue([REVIEW(), REVIEW({ id: 'rv2', status: 'hidden', hiddenReason: 'سبّة', comment: 'كلام تاني' })]);
    api.updateAdminReview.mockResolvedValue(REVIEW({ id: 'rv1', status: 'hidden', hiddenReason: 'كلام وحش' }));
    render(<AdminMessagesScreen />);
    await user.click(screen.getByRole('button', { name: ar('bo.ad.msg.tabReviews') }));
    await screen.findByText('كلام تاني');

    await user.click(screen.getByRole('button', { name: ar('bo.ad.msg.hideReview') }));
    const save = screen.getByRole('button', { name: ar('bo.ad.msg.saveHide') });
    expect(save.disabled).toBe(true);
    await user.type(screen.getByPlaceholderText(ar('bo.ad.msg.reasonPlaceholder')), 'كلام وحش');
    await user.click(save);

    expect(api.updateAdminReview).toHaveBeenCalledWith('rv1', { status: 'hidden', reason: 'كلام وحش' });
    expect((await screen.findAllByText(ar('bo.ad.msg.hidden'))).length).toBeGreaterThan(0);
    expect(screen.getByText(ar('bo.ad.msg.hiddenBecause', { reason: 'سبّة' }))).toBeTruthy();
  });

  it('restores a hidden review without asking for a reason', async () => {
    api.listAdminReviews.mockResolvedValue([REVIEW({ status: 'hidden', hiddenReason: 'سبّة' })]);
    api.updateAdminReview.mockResolvedValue(REVIEW({ status: 'published' }));
    render(<AdminMessagesScreen />);
    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.msg.tabReviews') }));
    await screen.findByText('حلو');

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.msg.restore') }));

    expect(api.updateAdminReview).toHaveBeenCalledWith('rv1', { status: 'published' });
    expect(await screen.findByText(ar('bo.ad.msg.visible'))).toBeTruthy();
  });

  it('says a review with no words still has its stars', async () => {
    api.listAdminReviews.mockResolvedValue([REVIEW({ comment: '', storeNames: [], products: [] })]);
    render(<AdminMessagesScreen />);
    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.msg.tabReviews') }));

    expect(await screen.findByText(ar('bo.ad.msg.noWords'))).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
  });

  it('says the desk could not be read, and reads it again on refresh', async () => {
    api.listAdminMessages.mockRejectedValueOnce(new Error('server down'));
    render(<AdminMessagesScreen />);

    expect(await screen.findByText(ar('bo.ad.msg.loadError'))).toBeTruthy();
    expect(screen.getByText('server down')).toBeTruthy();

    api.listAdminMessages.mockResolvedValue([MESSAGE()]);
    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ad.msg.refresh') }));

    expect(await screen.findByText('الطلب وصل متأخر')).toBeTruthy();
  });
});
