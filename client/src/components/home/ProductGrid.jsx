import { Loader2 } from 'lucide-react';

import { CATEGORY_LABELS } from '../../data/sample';
import { cn } from '../../lib/utils';
import { ProductCard } from './ProductCard';

/* Used only when the API is unreachable and the grid is showing sample data;
   with a live catalogue the chips are whatever /api/v1/categories returned. */
const FALLBACK_FILTERS = [
  { value: 'all', label: 'الكل' },
  { value: 'electronics', label: CATEGORY_LABELS.electronics },
  { value: 'fashion', label: CATEGORY_LABELS.fashion },
  { value: 'home', label: CATEGORY_LABELS.home },
  { value: 'gaming', label: CATEGORY_LABELS.gaming },
];

/**
 * The main grid. It renders whatever `/api/v1/products` returned; when the API
 * is unreachable it renders the prototype catalogue instead and says so in
 * small type next to the heading, so nobody mistakes sample data for live data.
 */
export function ProductGrid({ items, chips, source, error, loading, query, category, onCategoryChange, store, onClearStore, onOpen }) {
  const filters = chips && chips.length ? [{ value: 'all', label: 'الكل' }, ...chips.map((chip) => ({ value: chip.slug, label: chip.label }))] : FALLBACK_FILTERS;
  const needle = query.trim();
  const visible = items.filter((product) => {
    /* With a live catalogue the server already filtered by category; sieving
       again here would drop rows whose slug is normalised differently. The
       client-side filter is only for the sample fallback. */
    const inCategory = source === 'api' || category === 'all' || product.cat === category;
    const inQuery =
      !needle ||
      product.title.includes(needle) ||
      (product.catLabel || '').includes(needle) ||
      (CATEGORY_LABELS[product.cat] || '').includes(needle);
    return inCategory && inQuery;
  });

  return (
    <section id="grid" aria-labelledby="grid-title" className="mx-auto mt-8 w-full max-w-[1280px] px-5 max-[560px]:px-3.5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 id="grid-title" className="text-[22px] font-extrabold max-[760px]:text-[19px]">
            مختارات لك
          </h2>
          {source === 'api' ? (
            <span className="rounded-pill bg-link-tint px-2.5 py-0.5 font-head text-[11px] font-extrabold text-link-deep">
              مباشر من الـ API
            </span>
          ) : (
            <span
              className="rounded-pill bg-danger-tint px-2.5 py-0.5 font-head text-[11px] font-extrabold text-danger"
              title={error || ''}
            >
              بيانات تجريبية — الـ API مش متاح
            </span>
          )}
        </div>

        {store ? (
          <button
            type="button"
            onClick={onClearStore}
            className="inline-flex items-center gap-1.5 rounded-pill border border-gold bg-gold/15 px-3 py-[7px] text-[13px] font-bold text-body transition-colors hover:bg-gold/25"
          >
            بتشوف منتجات {store.name}
            <span aria-hidden="true" className="text-[15px] leading-none">×</span>
            <span className="sr-only">إلغاء تصفية المتجر</span>
          </button>
        ) : null}

        <div
          role="tablist"
          aria-label="تصفية حسب القسم"
          className="no-scrollbar flex flex-wrap gap-2 max-[560px]:w-full max-[560px]:flex-nowrap max-[560px]:overflow-x-auto max-[560px]:pb-1"
        >
          {filters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              role="tab"
              aria-selected={category === filter.value}
              onClick={() => onCategoryChange(filter.value)}
              className={cn(
                'shrink-0 rounded-pill border border-line bg-chip px-3.5 py-[7px] text-[13.5px] font-bold text-muted transition-all duration-200 ease-out-soft hover:-translate-y-px hover:border-line-strong hover:text-body max-[560px]:px-3 max-[560px]:text-[12.5px]',
                category === filter.value && 'border-chip-on bg-chip-on text-chip-on-text hover:border-chip-on hover:text-chip-on-text',
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          بنجيب المنتجات…
        </p>
      ) : visible.length ? (
        <ul className="grid grid-cols-5 gap-3.5 max-[1400px]:grid-cols-4 max-[1180px]:grid-cols-3 max-[760px]:grid-cols-2 max-[760px]:gap-3 max-[560px]:gap-2.5">
          {visible.map((product, index) => (
            <li key={category + '|' + needle + '|' + product.id}>
              <ProductCard product={product} index={index} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-10 text-center text-[15px] text-muted">
          لا توجد منتجات مطابقة. جرّب كلمة بحث أخرى أو اختر «الكل».
        </p>
      )}
    </section>
  );
}
