/**
 * Product photos arrive from Cloudinary at whatever size the seller uploaded,
 * and every place they are shown is small: a 44px square in a list, a tile in
 * the editor, the hero on the product page. Shipping the original into all of
 * them wastes the reader's data and slows the first paint, so each slot asks
 * Cloudinary for the size it actually renders at and lets it pick the format
 * and the quality (`f_auto,q_auto`).
 *
 * `c_limit` is the other half of that: a photo narrower than the width we ask
 * for is returned at its own size instead of being blown up. Cloudinary would
 * otherwise invent pixels for a small upload and charge the reader for them.
 *
 * Two widths per slot, so a phone does not download a desktop's pixels: `src`
 * is the 1x of the slot, and `srcSet` offers a 1x and a 2x candidate the
 * browser chooses between with the slot's own `sizes`. A URL that is not a
 * Cloudinary upload - a seeded local image, a file an admin pasted from
 * elsewhere - is returned untouched: this only rewrites what it understands.
 */
const UPLOAD = '/image/upload/';

/** The width a slot asks for when it can only ask for one (the `src`). */
const WIDTHS = {
  thumb: 96,
  tile: 240,
  card: 640,
  promo: 560,
  hero: 1200,
};

/** The candidates a slot offers the browser, smallest first. */
const SRCSET_WIDTHS = {
  thumb: [96, 192],
  tile: [240, 480],
  card: [320, 640],
  promo: [280, 560],
  hero: [480, 768, 1200],
};

function isCloudinaryUpload(url) {
  return Boolean(url) && typeof url === 'string' && url.includes('res.cloudinary.com') && url.includes(UPLOAD);
}

function atWidth(url, width) {
  return url.replace(UPLOAD, `${UPLOAD}f_auto,q_auto,c_limit,w_${width}/`);
}

export function imageUrl(url, slot = 'card') {
  if (!isCloudinaryUpload(url)) return url;

  return atWidth(url, WIDTHS[slot] ?? WIDTHS.card);
}

/**
 * The same photo at each width the slot can render at, as a `srcset` value.
 * `undefined` for a photo this does not understand, which leaves the plain
 * `src` in charge.
 */
export function imageSrcSet(url, slot = 'card') {
  if (!isCloudinaryUpload(url)) return undefined;

  const widths = SRCSET_WIDTHS[slot] ?? SRCSET_WIDTHS.card;

  return widths.map((width) => `${atWidth(url, width)} ${width}w`).join(', ');
}
