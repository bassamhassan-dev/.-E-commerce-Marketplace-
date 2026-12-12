import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { copyFor } from '../../lib/copy';
import { ConversationList, peerTitle } from './ConversationList';

const ar = (key) => copyFor('ar', key);
const SHOP = { role: 'seller', name: { ar: 'منى' }, store: { name: { ar: 'النور' } } };
const BUYER = { role: 'customer', name: { ar: 'كريم' } };
const ROWS = [
  { id: 'c1', peer: SHOP, unread: 2, lastMessage: { body: 'عندك مقاس تاني؟', kind: 'text', at: new Date().toISOString() } },
  { id: 'c2', peer: BUYER, unread: 0, lastMessage: { kind: 'image', body: null, mine: true, at: new Date().toISOString() } },
];

const mount = (props = {}) => {
  const onPick = vi.fn();
  render(<ConversationList conversations={ROWS} activeId="c1" onPick={onPick} loading={false} {...props} />);
  return onPick;
};

describe('peerTitle', () => {
  it('names a thread by the shop for a buyer, and by the person for a seller', () => {
    expect(peerTitle(SHOP)).toBe('النور');
    expect(peerTitle(BUYER)).toBe('كريم');
    expect(peerTitle(null)).toBe(ar('chat.conversationFallback'));
    expect(peerTitle({ role: 'customer' })).toBe(ar('chat.customerFallback'));
  });
});

describe('the conversation list', () => {
  it('shows each thread with its unread count, and marks the open one', () => {
    mount();

    expect(screen.getByText('النور')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('عندك مقاس تاني؟')).toBeTruthy();
    expect(screen.getByText(new RegExp(ar('chat.image')))).toBeTruthy();
    const [first, second] = screen.getAllByRole('button');
    expect(first.getAttribute('aria-current')).toBe('true');
    expect(second.getAttribute('aria-current')).toBeNull();
  });

  it('opens the thread that was picked', async () => {
    const onPick = mount();

    await userEvent.setup().click(screen.getByText('كريم'));

    expect(onPick).toHaveBeenCalledWith('c2');
  });

  it('filters by name or by the last message, and says when nothing matches', async () => {
    const user = userEvent.setup();
    mount();
    const box = screen.getByRole('searchbox');

    await user.type(box, 'مقاس');
    expect(screen.getByText('النور')).toBeTruthy();
    expect(screen.queryByText('كريم')).toBeNull();

    await user.clear(box);
    await user.type(box, 'zzz');
    expect(screen.getByText(ar('chat.noMatch'))).toBeTruthy();
  });

  it('says it is loading, and has a different first line for a seller with no threads', () => {
    const { unmount } = render(<ConversationList conversations={null} loading onPick={() => {}} />);
    expect(screen.getByText(ar('chat.loading'))).toBeTruthy();
    unmount();

    render(<ConversationList conversations={[]} loading={false} isSeller onPick={() => {}} />);
    expect(screen.getByText(ar('chat.emptySellerFirst'))).toBeTruthy();
  });
});
