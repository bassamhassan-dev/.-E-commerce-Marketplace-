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
 * The words worth matching on, from the description the model wrote.
 *
 * Short words and punctuation are dropped: they match everything and so order
 * nothing.
 */
function wordsOf(described) {
  return [
    described.type,
    ...(described.colors ?? []),
    described.material,
    described.style,
    ...(described.keywords ?? []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 2);
}

/** How many of the words a product's own text already contains. */
function overlap(text, words) {
  const haystack = text.toLowerCase();
  let hits = 0;
  for (const word of words) if (haystack.includes(word)) hits += 1;
  return hits;
}

/**
 * The embedding budget for the whole process.
 *
 * The provider counts every embedded text against a per-minute quota, so a
 * catalogue filled in one burst is refused with a 429 and nothing is left to
 * compare against. The window lives here, at the same scope as the account it
 * spends, so two shoppers searching at once share one budget instead of each
 * spending it.
 */
function createBudget(perMinute) {
  const windowMs = 60_000;
  let used = 0;
  let since = Date.now();

  return {
    take(count) {
      const now = Date.now();
      if (now - since >= windowMs) {
        since = now;
        used = 0;
      }

      const granted = Math.max(0, Math.min(count, perMinute - used));
      used += granted;
      return granted;
    },
  };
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
  const budget = createBudget(ai.embedPerMinute ?? 90);
  /**
   * The vectors for a page of products, computed once and kept.
   *
   * A product whose text changed is embedded again; nothing else is ever
   * re-embedded, so the catalogue side settles to zero calls once warm.
   */
  async function vectorsFor(products, words) {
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

    // The products whose own text already looks like the photo go first. When
    // the budget runs out, what is left unembedded is the least likely answer,
    // and the next search picks it up.
    if (words.length) {
      const order = new Map(missing.map((entry) => [entry, overlap(entry.text, words)]));
      missing.sort((left, right) => order.get(right) - order.get(left));
    }

    const chunk = 20;
    for (let start = 0; start < missing.length; start += chunk) {
      const slice = missing.slice(start, start + chunk);
      const granted = budget.take(slice.length);
      if (granted === 0) break;

      const asked = slice.slice(0, granted);

      let vectors;
      try {
        vectors = await ai.embedMany(asked.map((entry) => entry.text));
      } catch (error) {
        // A quota refusal pauses the filling, it does not fail the search: what
        // is stored is scored now, the rest is embedded by a later search.
        logger.warn(
          { error: error.message, stored: byId.size, asked: asked.length },
          'catalogue embeddings paused',
        );
        break;
      }

      for (const [index, entry] of asked.entries()) {
        const vector = vectors[index];
        if (!vector) continue;

        const saved = await ProductVector.findOneAndUpdate(
          { product: entry.product._id },
          { product: entry.product._id, hash: entry.hash, model: ai.embedModel, vector },
          { upsert: true, new: true },
        ).lean();

        byId.set(String(entry.product._id), saved);
      }

      if (granted < slice.length) break;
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

    const words = wordsOf(described);

    const [queryVector, products] = await Promise.all([
      ai.embed(query),
      Product.find({ status: PRODUCT_STATUS.PUBLISHED })
        .populate('store', 'name slug')
        .populate('category', 'name')
        .limit(300)
        .lean(),
    ]);

    const vectors = await vectorsFor(products, words);

    // A product with no vector has not been compared with anything, so it is
    // not a 0% match: it is absent. Listing it as 0% would be a claim the
    // search never made, and would push real matches off the end of the list.
    const compared = products.filter((product) => vectors.has(String(product._id)));

    if (compared.length === 0) {
      throw new AppError(
        'AI_UNAVAILABLE',
        'No product in the catalogue could be compared with the photo yet',
      );
    }

    const scored = compared
      .map((product) => ({
        product,
        similarity: Math.max(0, Math.min(1, cosine(queryVector, vectors.get(String(product._id)).vector))),
      }))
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
