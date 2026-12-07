import { useCopy } from '../../lib/copy';
import { useEffect, useState } from 'react';

import { loadGrid } from '../../api/catalog';
import { SectionRow } from './SectionRow';

/**
 * «الأكثر مبيعاً»: the one shelf nobody builds.
 *
 * The server ranks it by the sales counter, and the counter only counts what
 * was delivered, so this is not a curated list and the admin never picks the
 * products in it. He can show it, hide it and move it with the rest of the
 * sections, which is the whole of his control over it.
 *
 * A shelf of one is not a shelf: under two products this draws nothing, so a
 * young store shows no section rather than a row with a single card in it. An
 * empty or failed answer draws nothing either, because a homepage that says
 * "best sellers" and then shows nothing is worse than one without it.
 */
export function BestSellers({ onOpen }) {
  const t = useCopy();
  const [products, setProducts] = useState([]);

  useEffect(() => {
    let alive = true;

    loadGrid({ sort: 'best_selling' })
      .then((page) => {
        if (alive) setProducts(page?.items ?? []);
      })
      .catch(() => {
        if (alive) setProducts([]);
      });

    return () => {
      alive = false;
    };
  }, []);

  if (products.length < 2) return null;

  return <SectionRow title={t('shelf.bestSellers')} products={products} onOpen={onOpen} />;
}
