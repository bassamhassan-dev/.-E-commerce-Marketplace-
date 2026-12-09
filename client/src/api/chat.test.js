import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/api', () => ({ API_BASE: 'http://api', request: vi.fn() }));

const { request } = await import('../lib/api');
const chat = await import('./chat');

beforeEach(() => {
  vi.resetAllMocks();
  request.mockResolvedValue({});
});

describe('the chat calls', () => {
  it('reads the conversations', async () => {
    request.mockResolvedValue({ conversations: [{ id: 'c1' }] });

    expect(await chat.loadConversations()).toEqual([{ id: 'c1' }]);
    expect(request).toHaveBeenCalledWith('/api/v1/chat/conversations?limit=50');
  });

  it('opens a conversation from a shop, from a person, or from neither', async () => {
    request.mockResolvedValue({ conversation: { id: 'c1' } });

    await chat.startConversation({ storeSlug: 'nour' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/chat/conversations', {
      method: 'POST',
      body: { storeSlug: 'nour' },
    });

    await chat.startConversation({ userId: 'u1' });
    expect(request.mock.calls.at(-1)[1].body).toEqual({ userId: 'u1' });

    await chat.startConversation({});
    expect(request.mock.calls.at(-1)[1].body).toEqual({});
  });

  it('reads messages around a cursor, and asks for none when it has no cursor', async () => {
    await chat.loadMessages('c1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/chat/conversations/c1/messages');

    await chat.loadMessages('c1', { before: 'm1' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/chat/conversations/c1/messages?before=m1');

    await chat.loadMessages('c1', { after: 'm2' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/chat/conversations/c1/messages?after=m2');
  });

  it('sends text, and sends a photo with a caption only when there is one', async () => {
    request.mockResolvedValue({ message: { id: 'm1' } });

    expect(await chat.sendMessage('c1', 'أهلا')).toEqual({ id: 'm1' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/chat/conversations/c1/messages', {
      method: 'POST',
      body: { body: 'أهلا' },
    });

    await chat.sendImage('c1', { publicId: 'p' });
    expect(request.mock.calls.at(-1)[1].body).toEqual({ image: { publicId: 'p' } });

    await chat.sendImage('c1', { publicId: 'p' }, 'شوف');
    expect(request.mock.calls.at(-1)[1].body).toEqual({ image: { publicId: 'p' }, body: 'شوف' });
  });

  it('deletes a message and marks a conversation read', async () => {
    await chat.deleteChatMessage('c1', 'm1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/chat/conversations/c1/messages/m1', {
      method: 'DELETE',
    });

    await chat.markConversationRead('c1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/chat/conversations/c1/read', {
      method: 'POST',
    });
  });

  it('reads the unread total', async () => {
    request.mockResolvedValue({ unread: 3 });

    expect(await chat.loadUnreadTotal()).toBe(3);
    expect(request).toHaveBeenCalledWith('/api/v1/chat/unread-count');
  });

  it('uploads a photo straight to the provider with the signature it was given', async () => {
    request.mockResolvedValue({
      upload: { uploadUrl: 'https://cloud.example/up', fields: { signature: 's', folder: 'chat' } },
    });
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ public_id: 'p', secure_url: 'https://img/1.jpg', width: 8, height: 6 }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const file = new File(['x'], 'p.jpg', { type: 'image/jpeg' });
    const result = await chat.uploadChatImage('c1', file);

    expect(result).toEqual({ publicId: 'p', url: 'https://img/1.jpg', width: 8, height: 6 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://cloud.example/up');
    expect(init.method).toBe('POST');
    const form = init.body;
    expect(form.get('signature')).toBe('s');
    expect(form.get('folder')).toBe('chat');
    expect(form.get('file')).toBe(file);

    vi.unstubAllGlobals();
  });

  it('says the upload did not go through rather than handing back an empty photo', async () => {
    request.mockResolvedValue({ upload: { uploadUrl: 'https://cloud.example/up', fields: {} } });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));

    await expect(
      chat.uploadChatImage('c1', new File(['x'], 'p.jpg', { type: 'image/jpeg' })),
    ).rejects.toThrow('الرفع مش راضي يكمل، جرّب تاني');

    vi.unstubAllGlobals();
  });
});
