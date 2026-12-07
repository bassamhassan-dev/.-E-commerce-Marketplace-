import { useEffect, useRef, useState } from 'react';

import { cn } from '../lib/utils';
import { useReducedMotion } from '../hooks/useReducedMotion';

/**
 * Scroll reveal: fades and lifts its children the first time they enter the
 * viewport, staggered by `delay` (0, 1, 2, ...). The animation itself lives in
 * index.css so it can be switched off wholesale by `prefers-reduced-motion`.
 */
export function Reveal({ as: Tag = 'div', delay = 0, className, children, ...rest }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const [seen, setSeen] = useState(reduced);

  useEffect(() => {
    if (reduced || seen) return undefined;
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window)) {
      setSeen(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced, seen]);

  return (
    <Tag
      ref={ref}
      className={cn('reveal', seen && 'is-in', className)}
      style={{ '--i': delay }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
