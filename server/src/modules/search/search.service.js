import { normalizeSearchText } from '../../shared/text/search-text.js';
import { escapeRegex } from '../../shared/utils/regex.js';
import { Category } from '../category/category.model.js';
import { Product } from '../product/product.model.js';
import { PRODUCT_STATUS } from '../product/product.states.js';
import { STORE_STATUS } from '../seller/seller.states.js';
import { Store } from '../seller/store.model.js';

/**
 * A type-ahead list has to fit one glance above the keyboard, so it is capped:
 * four products, two categories, two stores. Products take the most slots
 * because that is what a buyer typing into a shop is usually after, and a list
 * that scrolls is a list nobody reads.
 */
export const SUGGESTION_CAPS = Object.freeze({ products: 4, categories: 2, stores: 2 });

/** One character matches nearly everything: not useful, and not cheap. */
const SHORTEST_QUERY = 2;

function labelOf(name) {
  if (name && typeof name === 'object') return { ar: name.ar ?? null, en: name.en ?? null };

  return { ar: name ?? null, en: name ?? null };
}

/** Prefix matches first, then the rows that merely contain the text. */
function orderByPrefix(rows, normalized, cap) {
  const starts = [];
  const contains = [];

  for (const row of rows) {
    if (row.search?.text?.startsWith(normalized)) starts.push(row);
    else contains.push(row);
  }

  return [...starts, ...contains].slice(0, cap);
}

export function createSearchService() {
  /**
   * What the search box offers while the buyer types. Everything here is
   * something a visitor could already see: published products in active stores,
   * live categories, active stores. A draft is never suggested, and a suspended
   * store cannot be reached through a suggestion.
   */
  async function suggestions({ q }) {
    const normalized = normalizeSearchText(q);

    if (normalized.length < SHORTEST_QUERY) return { query: q, suggestions: [] };

    const pattern = new RegExp(escapeRegex(normalized));
    const activeStores = await Store.distinct('_id', { status: STORE_STATUS.ACTIVE });

    const [products, categories, stores] = await Promise.all([
      Product.find({
        status: PRODUCT_STATUS.PUBLISHED,
        store: { $in: activeStores },
        'search.text': pattern,
      })
        .select('name slug search.text')
        .limit(SUGGESTION_CAPS.products * 3),
      Category.find({ isActive: true, 'search.text': pattern })
        .select('name slug search.text')
        .limit(SUGGESTION_CAPS.categories * 3),
      Store.find({ status: STORE_STATUS.ACTIVE, 'search.text': pattern })
        .select('name slug search.text')
        .limit(SUGGESTION_CAPS.stores * 3),
    ]);

    return {
      query: q,
      suggestions: [
        ...orderByPrefix(products, normalized, SUGGESTION_CAPS.products).map((product) => ({
          type: 'product',
          id: String(product._id),
          slug: product.slug,
          label: labelOf(product.name),
        })),
        ...orderByPrefix(categories, normalized, SUGGESTION_CAPS.categories).map((category) => ({
          type: 'category',
          id: String(category._id),
          slug: category.slug,
          label: labelOf(category.name),
        })),
        ...orderByPrefix(stores, normalized, SUGGESTION_CAPS.stores).map((store) => ({
          type: 'store',
          id: String(store._id),
          slug: store.slug,
          label: labelOf(store.name),
        })),
      ],
    };
  }

  return { suggestions };
}
