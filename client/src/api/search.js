/**
 * Suggestions for the header search: one module, one interface.
 *
 * The dropdown never talks HTTP itself. It calls `fetchSuggestions(query,
 * { signal })` and gets back the client's own rows, so the endpoint's payload
 * is mapped in exactly one place:
 *
 *   Suggestion = {
 *     id:    string,        stable key (type + id)
 *     type:  'product' | 'category' | 'store',
 *     slug:  string,
 *     title: string,        the Arabic label, as the server sent it
 *     sub:   string,        what kind of thing this is, in Arabic
 *   }
 *
 *   fetchSuggestions -> { items: Suggestion[], ready: boolean }
 *
 * The server owns the matching and the ordering (prefix hits first, then the
 * ones that merely contain the text), so nothing here re-sorts or re-filters.
 * `ready: false` means we have not asked the catalogue anything, which is not
 * the same as "no results" and must not be shown as such.
 */
import { request } from '../lib/api';
import { nameOf } from '../lib/format';

export const SUGGESTIONS_ENDPOINT = '/api/v1/search/suggestions?q=';

const KIND = { product: 'suggest.product', category: 'suggest.category', store: 'suggest.store' };

export async function fetchSuggestions(query, { signal } = {}) {
  const data = await request(SUGGESTIONS_ENDPOINT + encodeURIComponent(query), {
    auth: false,
    signal,
  });
  const rows = (data && data.suggestions) || [];
  return { items: rows.map(toSuggestion).filter(Boolean), ready: true };
}

function toSuggestion(row) {
  const label = row && row.label;
  const title = nameOf(label);
  if (!row || !row.type || !row.slug || !title) return null;

  return {
    id: row.type + ':' + (row.id || row.slug),
    type: row.type,
    slug: row.slug,
    title,
    sub: KIND[row.type] || '',
  };
}
