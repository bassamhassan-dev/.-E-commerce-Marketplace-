/**
 * The seller's sheet, in and out.
 *
 * The file is read in the browser and travels as base64: the server owns the
 * parsing, because a Google Sheet link, when it comes, will be parsed there too
 * and the rows must look the same whichever way they arrived.
 */
import { request } from '../lib/api';

/** 5 MB is the server's own limit; refusing here saves the upload. */
export const SHEET_MAX_BYTES = 5 * 1024 * 1024;

const EXCEL = /\.xlsx?$/i;

function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(new Error('unreadable'));
    reader.readAsDataURL(file);
  });
}

/** `{ rows, summary, aiUsed, format, truncated }`, or the server's own refusal. */
export async function previewSheet(file) {
  if (!file) throw new Error('no-file');
  if (file.size > SHEET_MAX_BYTES) throw new Error('FILE_TOO_LARGE');

  const content = await readAsBase64(file);

  return request('/api/v1/seller/import/preview', {
    method: 'POST',
    body: { fileName: file.name, content },
    // A hundred rows go to the writing service in chunks; this is not a read.
    timeout: 120000,
  });
}

/** Creates the rows the seller kept. Every one lands as a draft. */
export const commitRows = (rows) =>
  request('/api/v1/seller/import/commit', { method: 'POST', body: { rows }, timeout: 120000 });

/** The category picker's choices: the shop's live tree, flattened. */
export async function loadCategoryChoices() {
  const tree = await request('/api/v1/categories', { auth: false });
  const list = Array.isArray(tree) ? tree : [];

  const flat = [];
  const walk = (nodes, depth) => {
    for (const node of nodes) {
      if (!node || !node.id) continue;
      flat.push({
        id: node.id,
        label: (node.name && (node.name.ar || node.name.en)) || node.slug || '',
        depth,
      });
      if (Array.isArray(node.children)) walk(node.children, depth + 1);
    }
  };
  walk(list, 0);

  return flat;
}

export { EXCEL };
