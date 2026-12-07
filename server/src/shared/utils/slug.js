/**
 * A URL-safe slug from a latin name. Arabic names produce an empty string on
 * purpose: the caller decides the fallback (a random suffix), so two Arabic
 * store names never collide on the same slug.
 */
export function slugify(value, { maxLength = 40 } = {}) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength);
}
