import { useEffect, useState } from 'react';

/**
 * Whether a media query matches right now, and it keeps up when the window
 * changes size.
 *
 * A breakpoint that only decides where a block sits is a layout question, and
 * CSS answers those. This is for the rarer case where the same block has to be
 * a child of a different parent on a phone, which no stylesheet can express
 * without a second copy of the markup on the page.
 */
export function useMediaQuery(query) {
  const read = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false;

  const [matches, setMatches] = useState(read);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;

    const media = window.matchMedia(query);
    const onChange = (event) => setMatches(event.matches);

    setMatches(media.matches);
    media.addEventListener('change', onChange);

    return () => media.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}
