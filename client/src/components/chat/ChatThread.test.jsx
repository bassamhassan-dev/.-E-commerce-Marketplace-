import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ChatThread } from './ChatThread';

/**
 * The composer's one rule: picking a photo stages it, and only pressing send
 * posts it. Before this, choosing a file sent it on the spot, so a wrong pick
 * was already in the thread and already in the shop's Cloudinary account.
 */
const peer = {
  id: 'peer-1',
  name: 'بسام',
  role: 'customer',
  store: { name: { ar: 'النور إلكترونيكس', en: 'Al Nour Electronics' } },
};

function renderThread(overrides = {}) {
  const onSend = vi.fn(async () => true);
  const onPickImage = vi.fn();
  const onClearImage = vi.fn();

  render(
    <ChatThread
      peer={peer}
      messages={[]}
      loading={false}
      error={null}
      hasMore={false}
      loadingOlder={false}
      onLoadOlder={() => {}}
      onSend={onSend}
      onPickImage={onPickImage}
      pending={null}
      onClearImage={onClearImage}
      onBack={() => {}}
      sending={false}
      uploading={false}
      {...overrides}
    />,
  );

  return { onSend, onPickImage, onClearImage };
}

const photo = () => new File(['x'], 'photo.png', { type: 'image/png' });

describe('the chat composer', () => {
  it('stages a picked photo instead of sending it', async () => {
    const { onSend, onPickImage } = renderThread();
    const file = photo();

    fireEvent.change(document.querySelector('input[type=file]'), { target: { files: [file] } });

    expect(onPickImage).toHaveBeenCalledTimes(1);
    expect(onPickImage.mock.calls[0][0]).toBe(file);
    expect(onSend).not.toHaveBeenCalled();
  });

  it('sends the staged photo with its caption in one press, then clears the words', async () => {
    const user = userEvent.setup();
    const { onSend } = renderThread({
      pending: { file: photo(), url: 'blob:staged-photo' },
    });

    await user.type(screen.getByRole('textbox'), 'السعر كام؟');
    await user.click(screen.getByRole('button', { name: 'ابعت' }));

    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    expect(onSend).toHaveBeenCalledWith('السعر كام؟');
    await waitFor(() => expect(screen.getByRole('textbox').value).toBe(''));
  });

  it('keeps the words and the photo when the send is refused', async () => {
    const user = userEvent.setup();
    const refused = vi.fn(async () => false);
    renderThread({ pending: { file: photo(), url: 'blob:staged-photo' }, onSend: refused });

    await user.type(screen.getByRole('textbox'), 'السعر كام؟');
    await user.click(screen.getByRole('button', { name: 'ابعت' }));

    await waitFor(() => expect(refused).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('textbox').value).toBe('السعر كام؟');
    expect(screen.getByAltText('الصورة اللي اخترتها')).toBeTruthy();
  });

  it('lets the photo be removed before it is sent', async () => {
    const user = userEvent.setup();
    const { onClearImage } = renderThread({
      pending: { file: photo(), url: 'blob:staged-photo' },
    });

    await user.click(screen.getByRole('button', { name: 'امسح الصورة' }));

    expect(onClearImage).toHaveBeenCalledTimes(1);
  });

  it('cannot send while the upload is in flight', async () => {
    const user = userEvent.setup();
    const { onSend } = renderThread({
      pending: { file: photo(), url: 'blob:staged-photo' },
      uploading: true,
    });

    await user.type(screen.getByRole('textbox'), 'السعر كام؟');

    expect(screen.getByRole('button', { name: 'ابعت' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'امسح الصورة' }).disabled).toBe(true);
    expect(onSend).not.toHaveBeenCalled();
  });

  it('puts the bin on my own photo only, and hands that message back', async () => {
    const user = userEvent.setup();
    const onDeleteImage = vi.fn();
    const at = new Date().toISOString();
    const image = { url: 'https://res.cloudinary.com/demo/one.png', width: 800, height: 600 };
    const mine = {
      id: 'mine',
      kind: 'image',
      body: null,
      image,
      mine: true,
      read: false,
      createdAt: at,
    };
    const theirs = {
      id: 'theirs',
      kind: 'image',
      body: null,
      image,
      mine: false,
      read: true,
      createdAt: at,
    };

    renderThread({ messages: [mine, theirs], onDeleteImage });

    const bins = screen.getAllByRole('button', { name: 'امسح الصورة من المحادثة' });
    expect(bins).toHaveLength(1);

    await user.click(bins[0]);
    expect(onDeleteImage).toHaveBeenCalledWith(expect.objectContaining({ id: 'mine' }));
  });
});
