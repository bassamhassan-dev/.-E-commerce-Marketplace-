import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';

import { cn } from '../../lib/utils';
import { useCopy } from '../../lib/copy';

/**
 * A list whose order is the list.
 *
 * Dragging is pointer-based rather than a library: the rows are measured once at
 * the start of a drag, the row follows the pointer, and one call to `onReorder`
 * fires on release with the whole order, which is exactly what the server
 * accepts. Up and down buttons are there too, because drag alone is unusable with
 * a keyboard or on a phone.
 */
export function SortableRows({ items, onReorder, renderRow, busy = false }) {
  const t = useCopy();
  const [order, setOrder] = useState(items);
  const [dragging, setDragging] = useState(null);
  const listRef = useRef(null);
  const rects = useRef([]);
  const key = items.map((item) => item.id).join(',');

  // The screen owns the rows; a reload replaces them and the local order follows.
  useEffect(() => {
    setOrder(items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function commit(next) {
    setOrder(next);
    const before = items.map((item) => item.id).join(',');
    const after = next.map((item) => item.id).join(',');

    if (before !== after) onReorder(next.map((item) => item.id));
  }

  function move(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= order.length || busy) return;

    const next = [...order];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    commit(next);
  }

  function startDrag(event, index) {
    if (event.button !== 0 || busy) return;
    const rows = listRef.current ? [...listRef.current.querySelectorAll('[data-row]')] : [];
    rects.current = rows.map((row) => row.getBoundingClientRect());
    setDragging(index);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function dragTo(event) {
    if (dragging === null) return;
    const midpoints = rects.current.map((rect) => rect.top + rect.height / 2);
    let target = midpoints.filter((midpoint) => event.clientY > midpoint).length;
    if (target > order.length - 1) target = order.length - 1;
    if (target === dragging) return;

    const next = [...order];
    const [moved] = next.splice(dragging, 1);
    next.splice(target, 0, moved);
    setOrder(next);
    setDragging(target);
  }

  function endDrag() {
    if (dragging === null) return;
    setDragging(null);
    commit(order);
  }

  /* The order is local, the rows are not: a switch flipped or a shelf that
     stopped resolving comes back on the row the screen holds, so each row is
     read from `items` by id rather than from the copy this list froze when it
     first loaded. */
  const fresh = new Map(items.map((item) => [item.id, item]));

  return (
    <ul ref={listRef} className="flex flex-col gap-2">
      {order.map((item, index) => {
        const row = fresh.get(item.id) ?? item;

        return (
        <li
          key={item.id}
          data-row
          className={cn(
            'flex items-stretch gap-2 rounded-md border border-line bg-surface shadow-1 transition-shadow',
            dragging === index && 'shadow-3 ring-2 ring-gold/50',
            !row.isActive && 'opacity-60',
          )}
        >
          <div className="flex flex-col items-center justify-center gap-0.5 border-e border-line px-1">
            <button
              type="button"
              aria-label={t('bo.ad.sort.up')}
              disabled={index === 0 || busy}
              onClick={() => move(index, -1)}
              className="grid h-6 w-6 place-items-center rounded-xs text-muted transition-colors hover:bg-surface2 hover:text-body disabled:opacity-30"
            >
              <ChevronUp className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t('bo.ad.sort.drag')}
              onPointerDown={(event) => startDrag(event, index)}
              onPointerMove={dragTo}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={(event) => {
                if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  move(index, -1);
                }
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  move(index, 1);
                }
              }}
              className="grid h-6 w-6 cursor-grab place-items-center rounded-xs text-muted transition-colors hover:bg-surface2 hover:text-body active:cursor-grabbing"
            >
              <GripVertical className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t('bo.ad.sort.down')}
              disabled={index === order.length - 1 || busy}
              onClick={() => move(index, 1)}
              className="grid h-6 w-6 place-items-center rounded-xs text-muted transition-colors hover:bg-surface2 hover:text-body disabled:opacity-30"
            >
              <ChevronDown className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className="min-w-0 flex-1 p-3">{renderRow(row, index)}</div>
        </li>
        );
      })}
    </ul>
  );
}
