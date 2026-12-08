import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

import { copyFor, useCopy } from '../../lib/copy';
import { initialOf, nameOf, timeAgo } from '../../lib/format';
import { readLanguage } from '../../stores/language';
import { cn } from '../../lib/utils';

/** Outside a component there is no hook to read, so these ask the store. */
const say = (key) => copyFor(readLanguage(), key);

/** The letter a person is known by until they have a photo. */
export function PeerAvatar({ name, size = 'md' }) {
  const letter = initialOf(name, say('chat.unknownLetter'));

  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-gold-tint font-head font-extrabold text-gold-deep',
        size === 'lg' ? 'h-11 w-11 text-[16px]' : 'h-10 w-10 text-[14px]',
      )}
    >
      {letter}
    </span>
  );
}

/** What the row says under the name: the message, or that it is a photo. */
function previewOf(lastMessage) {
  if (!lastMessage) return say('chat.noMessages');
  // A photo may carry a caption, and the caption says more than the word
  // "Photo" does in a list.
  if (lastMessage.kind === 'image') return lastMessage.body || say('chat.image');

  return lastMessage.body || '';
}

/** Whose name the thread goes by, from the side that is reading it. */
export function peerTitle(peer) {
  // A buyer is looking at a shop, so the shop names the thread. A seller is
  // looking at a person, so the person does and the shop is only context.
  if (peer?.role === 'customer') return nameOf(peer?.name) || say('chat.customerFallback');

  return nameOf(peer?.store?.name) || nameOf(peer?.name) || say('chat.conversationFallback');
}

function ConversationRow({ conversation, active, onPick }) {
  const t = useCopy();
  const { peer, lastMessage, unread } = conversation;
  const title = peerTitle(peer);

  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(conversation.id)}
        aria-current={active ? 'true' : undefined}
        className={cn(
          'flex w-full items-center gap-3 px-3.5 py-3 text-start transition-colors duration-150',
          active ? 'bg-chip' : 'hover:bg-surface2',
        )}
      >
        <PeerAvatar name={title} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate font-head text-[14px] font-extrabold text-body">
              {title}
            </span>
            <span className="shrink-0 text-[11px] text-muted">
              {lastMessage?.at ? timeAgo(lastMessage.at) : ''}
            </span>
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-[12.5px]',
                unread > 0 ? 'font-bold text-body' : 'text-muted',
              )}
            >
              {lastMessage?.mine ? t('chat.you') : ''}
              {previewOf(lastMessage)}
            </span>
            {unread > 0 ? (
              <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-pill bg-gold px-1.5 font-head text-[11px] font-extrabold text-ink">
                {unread}
              </span>
            ) : null}
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * The first column: every thread the person is in, the one with something new
 * on top. The search filters what is already here instead of asking the server
 * again: the list is short by design and the words are on screen.
 */
export function ConversationList({ conversations, activeId, onPick, loading, isSeller = false }) {
  const t = useCopy();
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const list = conversations || [];
    const needle = query.trim();
    if (!needle) return list;

    return list.filter((row) => {
      const title = peerTitle(row.peer);
      const preview = row.lastMessage?.body || '';
      return (title + ' ' + preview).toLowerCase().includes(needle.toLowerCase());
    });
  }, [conversations, query]);

  return (
    <div className="flex h-full min-h-0 flex-col border-e border-line">
      <div className="border-b border-line px-3.5 py-3">
        <h1 className="font-head text-[17px] font-extrabold text-body">{t('chat.title')}</h1>
        <label className="mt-2.5 flex items-center gap-2 rounded-sm bg-surface2 px-2.5 py-2 max-[900px]:min-h-[44px]">
          <Search className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.9} aria-hidden="true" />
          <span className="sr-only">{t('chat.search')}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('chat.search')}
            className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-body outline-none placeholder:text-placeholder"
          />
        </label>
      </div>

      {loading ? (
        <p className="px-3.5 py-6 text-center text-[13px] text-muted">{t('chat.loading')}</p>
      ) : rows.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="font-head text-[14px] font-extrabold text-body">
            {query ? t('chat.noMatch') : t('chat.noMessages')}
          </p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            {query
              ? t('chat.tryOtherName')
              : isSeller
                ? t('chat.emptySellerFirst')
                : t('chat.emptyShopperFirst')}
          </p>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
          {rows.map((conversation) => (
            <ConversationRow
              key={conversation.id}
              conversation={conversation}
              active={conversation.id === activeId}
              onPick={onPick}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
