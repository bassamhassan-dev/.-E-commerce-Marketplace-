import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/chat', () => ({
  deleteChatMessage: vi.fn(),
  loadConversations: vi.fn(),
  loadMessages: vi.fn(),
  markConversationRead: vi.fn(),
  sendImage: vi.fn(),
  sendMessage: vi.fn(),
  uploadChatImage: vi.fn(),
}));
vi.mock('../../api/chatSocket', () => ({ openChatSocket: vi.fn() }));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../context/ToastContext', () => ({ useToast: vi.fn() }));
vi.mock('../../lib/router', () => ({
  navigate: vi.fn(),
  currentUrl: () => '/messages',
  messagesPath: (id) => `/messages/${id}`,
}));

const chat = await import('../../api/chat');
const { openChatSocket } = await import('../../api/chatSocket');
const { useAuth } = await import('../../context/AuthContext');
const { useToast } = await import('../../context/ToastContext');
const { navigate } = await import('../../lib/router');
const { ApiError } = await import('../../lib/api');
const { copyFor } = await import('../../lib/copy');
const { ChatPage } = await import('./ChatPage');

const ar = (key) => copyFor('ar', key);
const show = vi.fn();
const SHOP = { id: 'shop-user', role: 'seller', name: { ar: 'منى' }, store: { name: { ar: 'النور' } } };
const CONVERSATION = { id: 'c1', peer: SHOP, unread: 1, lastMessage: { body: 'أهلا', kind: 'text', at: new Date().toISOString() } };
const MSG = (over = {}) => ({ id: 'm1', kind: 'text', body: 'أهلا بيك', mine: false, read: false, createdAt: new Date().toISOString(), ...over });

function fakeSocket() {
  const handlers = {};
  return {
    handlers,
    emit: vi.fn(),
    on: (event, fn) => ((handlers[event] ||= []).push(fn)),
    off: (event, fn) => (handlers[event] = (handlers[event] || []).filter((h) => h !== fn)),
    fire: (event, payload) => (handlers[event] || []).forEach((fn) => fn(payload)),
  };
}

let socket;
beforeEach(() => {
  vi.resetAllMocks();
  socket = fakeSocket();
  openChatSocket.mockReturnValue(socket);
  useAuth.mockReturnValue({ status: 'signed-in', isSignedIn: true, user: { id: 'me', role: 'customer' } });
  useToast.mockReturnValue({ show });
  chat.loadConversations.mockResolvedValue([CONVERSATION]);
  chat.markConversationRead.mockResolvedValue({});
  chat.loadMessages.mockResolvedValue({ conversation: CONVERSATION, messages: [MSG()], hasMore: false });
});

describe('the messages screen', () => {
  it('asks a visitor to sign in and reads nothing', async () => {
    useAuth.mockReturnValue({ status: 'anonymous', isSignedIn: false, user: null });
    render(<ChatPage />);

    await userEvent.setup().click(screen.getByRole('button'));

    expect(chat.loadConversations).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/signin?next=' + encodeURIComponent('/messages'));
  });

  it('lists the threads, and opens one by its path', async () => {
    render(<ChatPage />);

    await userEvent.setup().click(await screen.findByText('النور'));

    expect(navigate).toHaveBeenCalledWith('/messages/c1');
  });

  it('says so when the list cannot be read, instead of staying on loading', async () => {
    chat.loadConversations.mockRejectedValue(new Error('down'));
    render(<ChatPage />);

    await waitFor(() => expect(screen.queryByText(ar('chat.loading'))).toBeNull());
  });

  describe('an open thread', () => {
    it('loads the messages and marks the thread read', async () => {
      render(<ChatPage conversationId="c1" />);

      expect(await screen.findByText('أهلا بيك')).toBeTruthy();
      expect(chat.loadMessages).toHaveBeenCalledWith('c1');
      await waitFor(() => expect(chat.markConversationRead).toHaveBeenCalledWith('c1'));
      expect(socket.emit).toHaveBeenCalledWith('chat:open', { conversationId: 'c1' });
    });

    it('says the thread is not there on a 404, and says it failed on anything else', async () => {
      chat.loadMessages.mockRejectedValueOnce(new ApiError('x', { status: 404, code: 'NOT_FOUND' }));
      const { unmount } = render(<ChatPage conversationId="c1" />);
      expect(await screen.findByText(ar('chat.notFound'))).toBeTruthy();
      unmount();

      chat.loadMessages.mockRejectedValueOnce(new ApiError('x', { status: 500, code: 'HTTP_500' }));
      render(<ChatPage conversationId="c1" />);
      expect(await screen.findByText(ar('chat.loadFailed'))).toBeTruthy();
    });

    it('sends what was typed and shows it in the thread', async () => {
      const user = userEvent.setup();
      chat.sendMessage.mockResolvedValue(MSG({ id: 'm2', body: 'ممكن مقاس 42؟', mine: true }));
      render(<ChatPage conversationId="c1" />);
      await screen.findByText('أهلا بيك');

      await user.type(screen.getByRole('textbox'), 'ممكن مقاس 42؟');
      await user.keyboard('{Enter}');

      expect(chat.sendMessage).toHaveBeenCalledWith('c1', 'ممكن مقاس 42؟');
      expect(await screen.findAllByText('ممكن مقاس 42؟')).toBeTruthy();
    });

    it('toasts the failure and keeps the draft when the send fails', async () => {
      const user = userEvent.setup();
      chat.sendMessage.mockRejectedValue(new Error('offline'));
      render(<ChatPage conversationId="c1" />);
      await screen.findByText('أهلا بيك');

      await user.type(screen.getByRole('textbox'), 'مرحبا');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(show).toHaveBeenCalledWith('offline'));
      expect(screen.getByRole('textbox').value).toBe('مرحبا');
    });

    it('appends a pushed message for the open thread and marks it read', async () => {
      render(<ChatPage conversationId="c1" />);
      await screen.findByText('أهلا بيك');
      chat.markConversationRead.mockClear();

      act(() =>
        socket.fire('chat:message', {
          conversationId: 'c1',
          message: { id: 'm9', kind: 'text', body: 'وصلت رسالة جديدة', senderId: 'shop-user', createdAt: new Date().toISOString() },
        }),
      );

      expect(await screen.findByText('وصلت رسالة جديدة')).toBeTruthy();
      await waitFor(() => expect(chat.markConversationRead).toHaveBeenCalledWith('c1'));
    });

    it('only refreshes the list for a message in another thread', async () => {
      render(<ChatPage conversationId="c1" />);
      await screen.findByText('أهلا بيك');
      chat.loadConversations.mockClear();

      act(() =>
        socket.fire('chat:message', {
          conversationId: 'other',
          message: { id: 'm9', kind: 'text', body: 'في شات تاني', senderId: 'x', createdAt: new Date().toISOString() },
        }),
      );

      await waitFor(() => expect(chat.loadConversations).toHaveBeenCalled());
      expect(screen.queryByText('في شات تاني')).toBeNull();
    });

    it('removes a deleted message from the open thread', async () => {
      render(<ChatPage conversationId="c1" />);
      await screen.findByText('أهلا بيك');

      act(() => socket.fire('chat:deleted', { conversationId: 'c1', messageId: 'm1' }));

      await waitFor(() => expect(screen.queryByText('أهلا بيك')).toBeNull());
    });

    it('asks only for what is newer after the socket reconnects', async () => {
      render(<ChatPage conversationId="c1" />);
      await screen.findByText('أهلا بيك');
      chat.loadMessages.mockClear();
      chat.loadMessages.mockResolvedValue({ conversation: CONVERSATION, messages: [MSG({ id: 'm5', body: 'اتبعتت وأنت offline' })], hasMore: false });

      act(() => socket.fire('connect'));

      await waitFor(() => expect(chat.loadMessages).toHaveBeenCalledWith('c1', { after: 'm1' }));
      expect(await screen.findByText('اتبعتت وأنت offline')).toBeTruthy();
    });

    it('leaves the room when the thread closes', async () => {
      const { unmount } = render(<ChatPage conversationId="c1" />);
      await screen.findByText('أهلا بيك');

      unmount();

      expect(socket.emit).toHaveBeenCalledWith('chat:close', { conversationId: 'c1' });
    });
  });
});
