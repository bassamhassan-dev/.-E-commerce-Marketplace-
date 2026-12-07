import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Hover-open menus for the header.
 *
 * A cursor crossing the header must not flash panels open, and moving
 * diagonally from a trigger into its panel must not dismiss it, so both
 * directions wait: `openDelay` before opening, `closeDelay` before closing.
 * While the pointer is anywhere inside the wrapper (trigger or panel) the
 * close is cancelled, and the panel also stays open while focus is inside it.
 *
 * Hover does not exist on a phone, so the trigger keeps a real click/tap
 * toggle, and focus opens the panel for the keyboard. Escape closes it.
 */
export function useHoverMenu({ openDelay = 120, closeDelay = 220 } = {}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const openTimer = useRef(null);
  const closeTimer = useRef(null);

  const clear = (timer) => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const openNow = useCallback(() => {
    clear(closeTimer);
    clear(openTimer);
    setOpen(true);
  }, []);

  const closeNow = useCallback(() => {
    clear(openTimer);
    clear(closeTimer);
    setOpen(false);
  }, []);

  const toggle = useCallback(() => {
    if (open) closeNow();
    else openNow();
  }, [open, closeNow, openNow]);

  const scheduleOpen = useCallback(() => {
    clear(closeTimer);
    clear(openTimer);
    openTimer.current = window.setTimeout(() => setOpen(true), openDelay);
  }, [openDelay]);

  const scheduleClose = useCallback(() => {
    clear(openTimer);
    clear(closeTimer);
    closeTimer.current = window.setTimeout(() => setOpen(false), closeDelay);
  }, [closeDelay]);

  useEffect(
    () => () => {
      clear(openTimer);
      clear(closeTimer);
    },
    [],
  );

  // Touch pointers fire enter/leave around a tap, which would open the panel
  // and immediately schedule it shut again. Hover is a mouse idea: only a mouse
  // pointer arms the delays, and a tap goes through the click toggle instead.
  const handlers = {
    onPointerEnter: (event) => {
      if (event.pointerType === 'mouse') scheduleOpen();
    },
    onPointerLeave: (event) => {
      if (event.pointerType === 'mouse') scheduleClose();
    },
    // Keyboard focus opens the panel; a pointer that merely focuses the
    // trigger (every tap does) must not, or the tap's own click would close
    // what the focus had just opened.
    onFocusCapture: (event) => {
      let visible = true;
      try {
        visible = event.target.matches(':focus-visible');
      } catch {
        visible = true;
      }
      if (visible) openNow();
    },
    onBlurCapture: (event) => {
      if (!wrapperRef.current || !wrapperRef.current.contains(event.relatedTarget)) scheduleClose();
    },
    onKeyDown: (event) => {
      if (event.key === 'Escape' && open) {
        event.stopPropagation();
        closeNow();
      }
    },
  };

  return { open, openNow, closeNow, toggle, wrapperRef, handlers };
}
