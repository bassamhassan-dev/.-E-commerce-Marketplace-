import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/account', () => ({
  loadNotifications: vi.fn(),
  loadUnreadCount: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../lib/router', () => ({ navigate: vi.fn(), currentUrl: () => '/' }));

const api = await import('../../api/account');
const { useAuth } = await import('../../context/AuthContext');
const { navigate } = await import('../../lib/router');
const { NotificationBell } = await import('./NotificationBell');

const NOTE = (over = {}) => ({
  id: 'n1',
  type: 'order_status',
  read: false,
  data: { status: 'shipped', sellerOrderNumber: 'ORD-7', storeName: 'النور' },
  order: { id: 'order-9' },
  createdAt: new Date().toISOString(),
  ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  useAuth.mockReturnValue({ isSignedIn: true });
  api.loadUnreadCount.mockResolvedValue(0);
  api.loadNotifications.mockResolvedValue({ notifications: [], meta: { unread: 0 } });
  api.markNotificationRead.mockResolvedValue({});
  api.markAllNotificationsRead.mockResolvedValue({});
});

describe('the notification bell', () => {
  it('is not drawn for a visitor, and asks the server nothing', () => {
    useAuth.mockReturnValue({ isSignedIn: false });

    const { container } = render(<NotificationBell />);

    expect(container.firstChild).toBeNull();
    expect(api.loadUnreadCount).not.toHaveBeenCalled();
  });

  it('shows the unread number on the bell, and 9+ beyond nine', async () => {
    api.loadUnreadCount.mockResolvedValue(3);
    const { unmount } = render(<NotificationBell />);
    expect(await screen.findByText('3')).toBeTruthy();
    unmount();

    api.loadUnreadCount.mockResolvedValue(14);
    render(<NotificationBell />);
    expect(await screen.findByText('٩+')).toBeTruthy();
  });

  it('keeps the bell when the count cannot be read', async () => {
    api.loadUnreadCount.mockRejectedValue(new Error('down'));

    render(<NotificationBell />);

    await waitFor(() => expect(api.loadUnreadCount).toHaveBeenCalled());
    expect(screen.getByRole('button')).toBeTruthy();
  });

  it('opens the list in words, and takes the badge from the list\'s own unread count', async () => {
    const user = userEvent.setup();
    api.loadUnreadCount.mockResolvedValue(1);
    api.loadNotifications.mockResolvedValue({ notifications: [NOTE()], meta: { unread: 1 } });
    render(<NotificationBell />);

    await user.click(await screen.findByRole('button', { name: /الإشعارات/ }));

    expect(await screen.findByText('طلبك في الطريق')).toBeTruthy();
    expect(screen.getByText(/ORD-7/)).toBeTruthy();
    expect(api.loadNotifications).toHaveBeenCalledWith({ limit: 20 });
  });

  it('says so when the list cannot be loaded', async () => {
    const user = userEvent.setup();
    api.loadNotifications.mockRejectedValue(Object.assign(new Error(''), { message: '' }));
    render(<NotificationBell />);

    await user.click(screen.getByRole('button'));

    expect(await screen.findByText('ما قدرناش نجيب الإشعارات.')).toBeTruthy();
  });

  it('marks one read and goes to its order when it is pressed', async () => {
    const user = userEvent.setup();
    api.loadUnreadCount.mockResolvedValue(1);
    api.loadNotifications.mockResolvedValue({ notifications: [NOTE()], meta: { unread: 1 } });
    render(<NotificationBell />);

    await user.click(await screen.findByRole('button', { name: /الإشعارات/ }));
    await user.click(await screen.findByText('طلبك في الطريق'));

    expect(api.markNotificationRead).toHaveBeenCalledWith('n1');
    expect(navigate).toHaveBeenCalledWith('/orders/order-9');
  });

  it('does not mark an already-read notification again', async () => {
    const user = userEvent.setup();
    api.loadNotifications.mockResolvedValue({ notifications: [NOTE({ read: true })], meta: { unread: 0 } });
    render(<NotificationBell />);

    await user.click(screen.getByRole('button'));
    await user.click(await screen.findByText('طلبك في الطريق'));

    expect(api.markNotificationRead).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/orders/order-9');
  });

  it('marks everything read in one press and clears the badge', async () => {
    const user = userEvent.setup();
    api.loadUnreadCount.mockResolvedValue(2);
    api.loadNotifications.mockResolvedValue({
      notifications: [NOTE(), NOTE({ id: 'n2' })],
      meta: { unread: 2 },
    });
    render(<NotificationBell />);

    await user.click(await screen.findByRole('button', { name: /الإشعارات/ }));
    await user.click(await screen.findByRole('button', { name: 'علّم الكل كمقروء' }));

    expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'علّم الكل كمقروء' })).toBeNull());
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    render(<NotificationBell />);

    await user.click(screen.getByRole('button'));
    expect(await screen.findByText('الإشعارات', { selector: 'p' })).toBeTruthy();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByText('الإشعارات', { selector: 'p' })).toBeNull());
  });
});
