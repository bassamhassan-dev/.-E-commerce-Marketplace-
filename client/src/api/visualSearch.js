/**
 * البحث بالصورة: the one place the client turns a photo into results.
 *
 * The server reads a JPEG, not whatever the phone produced: a modern camera
 * photo is several megabytes and none of that detail helps a description. The
 * picture is drawn onto a canvas, capped at 1024px on its long edge and sent as
 * JPEG, which keeps a search to a few hundred kilobytes.
 *
 * A PNG with transparency is painted onto white first. JPEG has no alpha, and
 * an unpainted canvas would send the transparent areas as black, which changes
 * what the model sees.
 */
import { request } from '../lib/api';
import { cardsFromProducts } from './catalog';

const MAX_EDGE = 1024;
const QUALITY = 0.82;
const LIMIT = 12;

/**
 * The photo as a data URL for the preview the panel shows while it waits. The
 * downscaled copy replaces it when the answer comes back.
 */
export const previewOf = (file) => readAsDataUrl(file);

/** Refused before the upload starts, so a 40 MB photo is not sent to fail. */
export const PHOTO_MAX_BYTES = 12 * 1024 * 1024;

/**
 * The photo as a data URL, which the page's own CSP already allows. A blob URL
 * would be blocked by it, and that would look like a broken photo rather than a
 * policy the app sets itself.
 */
function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('not-image'));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('not-image'));
    image.src = dataUrl;
  });
}

async function toJpegBase64(file) {
  const image = await loadImage(await readAsDataUrl(file));
  const scale = Math.min(1, MAX_EDGE / Math.max(image.width || 1, image.height || 1));
  const width = Math.max(1, Math.round((image.width || 1) * scale));
  const height = Math.max(1, Math.round((image.height || 1) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('not-image');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  const dataUrl = canvas.toDataURL('image/jpeg', QUALITY);

  // The same string serves both ends: the prefix-less half is what the server
  // reads, and the whole thing is a preview the CSP lets the page show.
  return { base64: dataUrl.slice(dataUrl.indexOf(',') + 1), preview: dataUrl };
}

/**
 * `{ described, preview, items: [{ card, similarity }] }`.
 *
 * `similarity` is the server's own 0-100 figure, kept as a number so the screen
 * decides how to write it. The cards come through the same mapper the grid uses,
 * so a result looks like every other product card in the shop.
 */
export async function searchByImage(file, { signal } = {}) {
  const { base64, preview } = await toJpegBase64(file);
  const data = await request('/api/v1/search/by-image', {
    method: 'POST',
    body: { image: base64, mimeType: 'image/jpeg', limit: LIMIT },
    signal,
    // A description and an embedding on a cold catalogue is slower than a read.
    timeout: 30000,
  });

  const rows = (data && data.results) || [];
  const cards = await cardsFromProducts(rows.map((row) => row.product));

  return {
    preview,
    described: (data && data.described) || null,
    items: rows.map((row, index) => ({ card: cards[index], similarity: row.similarity })),
  };
}
