import { useCopy } from '../../lib/copy';
import { cn } from '../../lib/utils';

/**
 * The suggestion panel under the header search, and the keys that drive it.
 *
 * The keyboard model, spelled out because it is the part that goes wrong:
 *  - Down and Up move the highlight and wrap around at both ends;
 *  - Enter takes the highlighted row, and does nothing special when nothing is
 *    highlighted, so the form still submits and the ordinary search still runs;
 *  - Escape closes the panel and leaves what was typed alone;
 *  - Tab is not intercepted: focus walks out of the field the way it always
 *    did, and the panel closes. Nothing here traps focus.
 */
export function useSuggestionKeys({ open, count, activeIndex, setActiveIndex, onPick, onClose }) {
  return (event) => {
    if (!open) return false;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (count ? (current + 1) % count : -1));
      return true;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (count ? (current - 1 + count) % count : -1));
      return true;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return true;
    }

    if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      onPick(activeIndex);
      return true;
    }

    return false;
  };
}

export function SearchSuggestions({
  id,
  open,
  items,
  ready,
  loading,
  activeIndex,
  onPick,
  onHover,
  listLabel,
}) {
  const t = useCopy();
  if (!open) return null;

  const empty = ready && !loading && items.length === 0;

  return (
    <div
      className="menu-panel absolute inset-x-0 top-[calc(100%+8px)] z-70 overflow-hidden rounded-md bg-surface p-1.5 shadow-3 animate-[pop-in_260ms_var(--ease-out-soft)] max-[900px]:top-[calc(100%+6px)]"
      id={id}
    >
      {empty ? (
        <p role="status" className="px-3 py-4 text-center text-[13px] text-muted">
          {t('search.noResults')}
        </p>
      ) : (
        <ul
          role="listbox"
          aria-label={listLabel}
          className="max-h-[min(60vh,380px)] divide-y divide-line overflow-y-auto"
        >
          {items.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => onHover(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onPick(index)}
                className={cn(
                  'flex w-full items-center gap-2.5 border-s-[3px] border-transparent px-2 py-2.5 text-start transition-colors',
                  index === activeIndex ? 'border-gold bg-gold/20 font-bold' : 'hover:bg-surface2',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="clamp-1 block text-[13.5px] font-bold text-body">
                    {item.title}
                  </span>
                  {item.sub ? (
                    <span className="block truncate text-[11.5px] text-muted">{t(item.sub)}</span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
