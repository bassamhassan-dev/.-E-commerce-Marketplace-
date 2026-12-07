import { useEffect, useState } from 'react';

import { fetchSuggestions } from '../api/search';

/**
 * Suggestions for what has been typed, asked for once typing stops.
 *
 * The rules the header depends on:
 *  - nothing goes out until the query has at least two characters, and nothing
 *    goes out past the length the endpoint accepts;
 *  - a 300ms pause is what triggers the request, not each keystroke;
 *  - typing again cancels the pending timer and aborts the request already in
 *    flight, so a slow answer for "lap" can never land on top of "laptop";
 *  - a failed request is not an error the shopper has to read: the list simply
 *    stays closed, and the plain search still works.
 */
const DELAY_MS = 300;
const MIN_CHARS = 2;
/* The endpoint answers 422 past 60 characters, so we stop asking there. */
const MAX_CHARS = 60;

export function useSearchSuggestions(query) {
  const [state, setState] = useState({
    items: [],
    ready: false,
    loading: false,
    open: false,
    for: '',
  });

  useEffect(() => {
    const text = query.trim();

    if (text.length < MIN_CHARS || text.length > MAX_CHARS) {
      setState({ items: [], ready: false, loading: false, open: false, for: '' });
      return undefined;
    }

    const controller = new AbortController();
    let alive = true;

    const timer = setTimeout(async () => {
      setState((current) => ({ ...current, loading: true }));
      try {
        const result = await fetchSuggestions(text, { signal: controller.signal });
        if (!alive) return;
        setState({
          items: result.items,
          ready: result.ready,
          loading: false,
          open: result.ready,
          for: text,
        });
      } catch (error) {
        if (!alive || error.name === 'AbortError') return;
        setState({ items: [], ready: false, loading: false, open: false, for: text });
      }
    }, DELAY_MS);

    return () => {
      alive = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return state;
}
