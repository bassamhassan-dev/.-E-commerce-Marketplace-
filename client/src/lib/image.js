/**
 * Product photos arrive from Cloudinary at whatever size the seller uploaded,
 * and every place they are shown is small: a 44px square in a list, a tile in
 * the editor, the hero on the product page. Shipping the original into all of
 * them wastes the reader's data and slows the first paint, so each slot asks
 * Cloudinary for the size it actually renders at and lets it pick the format
 * and the quality (`f_auto,q_auto`).
 *
 * Widths are twice the rendered width, so a retina screen still has pixels to
 * spare. A URL that is not a Cloudinary upload - a seeded local image, a file
 * an admin pasted from elsewhere - is returned untouched: this only rewrites
 * what it understands.
 */
const UPLOAD = '/image/upload/';

const WIDTHS = {
  thumb: 96,
  tile: 240,
  card: 640,
  hero: 1200,
};

export function imageUrl(url, slot = 'card') {
  if (!url || typeof url !== 'string') return url;
  if (!url.includes('res.cloudinary.com') || !url.includes(UPLOAD)) return url;

  return url.replace(UPLOAD, `${UPLOAD}f_auto,q_auto,w_${WIDTHS[slot] ?? WIDTHS.card}/`);
}
