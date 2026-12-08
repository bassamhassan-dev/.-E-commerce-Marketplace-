import { createHash } from 'node:crypto';

import { AppError } from '../../shared/errors/app-error.js';
import { Product } from '../product/product.model.js';
import { PRODUCT_STATUS } from '../product/product.states.js';
import { serializeProduct } from '../product/product.serializer.js';
import { ProductVector } from './product-vector.model.js';

/** The words a product is matched on. Prices and ids never enter the vector. */
function textOf(product) {
  // Attributes come back as a plain object from a lean query and as a Map when
  // the document is hydrated, so both shapes have to be read here. Assuming a
  // Map threw on every product and left the catalogue with no vectors at all.
  const attributes = (product.variants ?? [])
    .flatMap((variant) => {
      const held = variant?.attributes;
      if (!held) return [];
      return held instanceof Map ? [...held.values()] : Object.values(held);
    })
    .join(' ');

  return [
    product.name?.ar,
    product.name?.en,
    product.description?.ar,
    product.description?.en,
    product.category?.name?.ar,
    product.category?.name?.en,
    attributes,
  ]
    .filter(Boolean)
    .join(' \n ');
}

/**
 * The hash carries the model that made the vector. Switching embed models then
 * retires the whole catalogue on the next search instead of comparing a new
 * query vector against old vectors from a different space.
 */
function hashOf(text, model) {
  return createHash('sha1').update(`${model}\n${text}`).digest('hex');
}

/** Cosine similarity, the only number this feature reports. */
export function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) return 0;

  let dot = 0;
  let left = 0;
  let right = 0;
  for (let index = 0; index < a.length; index += 1) {
    dot += a[index] * b[index];
    left += a[index] * a[index];
    right += b[index] * b[index];
  }

  if (left === 0 || right === 0) return 0;

  return dot / (Math.sqrt(left) * Math.sqrt(right));
}

/**
 * Search by photo.
 *
 * The photo is described by the vision model, that description is embedded, and
 * the catalogue is compared against it. The number beside each result is a
 * computed similarity, never a claim that the product is the thing in the
 * picture: the same garment in another colour scores lower than the same photo,
 * and a plain white mug and a plain white bowl can both score high.
 */
export function createVisualSearchService({ ai, logger }) {
  /**
   * The vectors for a page of products, computed once and kept.
   *
   * A product whose text changed is embedded again; nothing else is ever
   * re-embedded, so the catalogue side settles to zero calls once warm.
   */
  async function vectorsFor(products) {
    const byId = new Map();
    if (products.length === 0) return byId;

    const stored = await ProductVector.find({
      product: { $in: products.map((product) => product._id) },
    }).lean();
    for (const row of stored) byId.set(String(row.product), row);

    const missing = [];
    for (const product of products) {
      const text = textOf(product);
      const hash = hashOf(text, ai.embedModel);
      const row = byId.get(String(product._id));

      if (row && row.hash === hash) continue;
      missing.push({ product, text, hash });
    }

    for (let start = 0; start < missing.length; start += 50) {
      const chunk = missing.slice(start, start + 50);
      const vectors = await ai.embedMany(chunk.map((entry) => entry.text));

      for (const [index, entry] of chunk.entries()) {
        const vector = vectors[index];
        if (!vector) continue;

        const saved = await ProductVector.findOneAndUpdate(
          { product: entry.product._id },
          { product: entry.product._id, hash: entry.hash, model: ai.embedModel, vector },
          { upsert: true, new: true },
        ).lean();

        byId.set(String(entry.product._id), saved);
      }
    }

    return byId;
  }

  async function byImage({ image, mimeType, limit = 12 }) {
    if (!ai.configured) {
      throw new AppError('AI_UNAVAILABLE', 'Search by photo needs a key this server does not have');
    }

    const described = await ai.describeImage({ base64: image, mimeType });
    const query = [
      described.type,
      ...described.colors,
      described.material,
      described.style,
      ...described.keywords,
    ]
      .filter(Boolean)
      .join(' ');

    const [queryVector, products] = await Promise.all([
      ai.embed(query),
      Product.find({ status: PRODUCT_STATUS.PUBLISHED })
        .populate('store', 'name slug')
        .populate('category', 'name')
        .limit(300)
        .lean(),
    ]);

    let vectors;
    try {
      vectors = await vectorsFor(products);
    } catch (error) {
      // The catalogue side is the expensive one. A search still answers with
      // what it has rather than failing because one embedding call timed out.
      logger.warn({ error: error.message }, 'catalogue embeddings incomplete');
      vectors = new Map();
    }

    const scored = products
      .map((product) => {
        const row = vectors.get(String(product._id));

        return {
          product,
          similarity: row ? Math.max(0, Math.min(1, cosine(queryVector, row.vector))) : 0,
        };
      })
      .sort((left, right) => right.similarity - left.similarity)
      .slice(0, limit);

    return {
      described,
      results: scored.map((entry) => ({
        product: serializeProduct(entry.product),
        similarity: Math.round(entry.similarity * 100),
      })),
    };
  }

  return { byImage };
}
