import { create } from 'zustand';

/**
 * The one confirmation surface in the app, as a store.
 *
 * It was a context with a useState inside it, which meant the promise carrying
 * the answer lived in a component's state. In a store the question outlives any
 * one renderer, the dialog is a single reader of it, and every caller still gets
 * a promise back from `ask` — so no screen changed.
 */
export const useConfirmStore = create((set, get) => ({
  request: null,
  ask: (options) =>
    new Promise((resolve) => {
      set({ request: { ...options, resolve } });
    }),
  close: (answer) => {
    const current = get().request;
    if (current) current.resolve(answer);
    set({ request: null });
  },
}));

/** The shape the screens already import: calling it asks the question. */
export function useConfirm() {
  return useConfirmStore((state) => state.ask);
}
