import { create } from 'zustand';

/**
 * The one-line confirmation at the bottom of the screen.
 *
 * Local UI state, so it belongs in a store rather than a context: a context
 * re-renders every consumer when a toast appears, and a toast appearing must not
 * redraw the catalogue. One at a time, gone in 2.4s, as it has always been.
 */
const LINGER_MS = 2400;

let timer = null;

export const useToast = create((set) => ({
  message: '',
  show: (text) => {
    set({ message: text });
    window.clearTimeout(timer);
    timer = window.setTimeout(() => set({ message: '' }), LINGER_MS);
  },
}));
