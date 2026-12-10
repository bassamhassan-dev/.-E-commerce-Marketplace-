import { randomBytes } from 'node:crypto';

import { AppError } from '../../shared/errors/app-error.js';
import { Category } from '../category/category.model.js';
import { poundsToPiasters, readSheet, toCount } from './sheet.js';

/**
 * Rows per provider call.
 *
 * Measured against the live model on Dec 10: a call costs about eight seconds
 * before the first row and roughly a second more per row, so four rows answer
 * in about ten and a half seconds and eight rows in about fifteen. The call
 * has to fit inside the provider timeout, and the sheet has to fit inside one
 * request, so the chunk is the size that leaves the most room on both: four
 * rows, about two thirds of the fifteen second budget.
 */
const AI_CHUNK = 4;

/**
 * How long the whole sheet is allowed to take before the rows still unasked are
 * marked and the request answers. The screen waits two minutes, so past this
 * point the seller is better served by a review with named rows than by a
 * request that never comes back.
 */
const AI_SHEET_BUDGET_MS = 90_000;

/**
 * What makes a line a claim about money rather than a fact about the product.
 *
 * The seller's price and any old price live in their own columns; a description
 * that carries a discount would advertise something the product does not have,
 * because an imported variant has no compareAtPrice. The prompt says not to
 * write one; this is the check that holds when it writes one anyway.
 */
const MONEY_CLAIM =
  /(خصم|تخفيض|توفير|وفر|وفّر|عرض خاص|أسعار|سعر|جنيه|ج\.م|discount|price|sale|save|EGP|\boff\b)/i;

/** The sentences of a text that say nothing about money. */
function withoutClaims(text) {
  return String(text ?? '')
    .split(/(?<=[.!؟?])\s+|\n+/)
    .filter((sentence) => sentence.trim() && !MONEY_CLAIM.test(sentence))
    .join(' ')
    .trim();
}

/**
 * The model's answer with every money claim taken out.
 *
 * A line that is only a claim disappears; a sentence that carries one is
 * dropped and the rest of the summary stays. The seller never sees a discount
 * in a field they are about to save.
 */
function withoutMoneyClaims(suggestion) {
  if (!suggestion) return null;

  const lines = (list) => list.filter((line) => !MONEY_CLAIM.test(line));

  return {
    ...suggestion,
    summaryAr: withoutClaims(suggestion.summaryAr),
    summaryEn: withoutClaims(suggestion.summaryEn),
    featuresAr: lines(suggestion.featuresAr),
    featuresEn: lines(suggestion.featuresEn),
    suitsForAr: withoutClaims(suggestion.suitsForAr),
    suitsForEn: withoutClaims(suggestion.suitsForEn),
    attributes: suggestion.attributes.filter(
      (attribute) =>
        !MONEY_CLAIM.test(
          `${attribute.nameAr} ${attribute.nameEn} ${attribute.valueAr} ${attribute.valueEn}`,
        ),
    ),
  };
}

/** Whether the model actually wrote anything for a row. */
function wrote(suggestion) {
  return Boolean(
    suggestion &&
      (suggestion.nameEn ||
        suggestion.summaryAr ||
        suggestion.summaryEn ||
        suggestion.featuresAr.length ||
        suggestion.attributes.length),
  );
}

const REFUSALS = {
  EMPTY_FILE: 'The file is empty',
  FILE_TOO_LARGE: 'The file is larger than 5 MB',
  UNREADABLE_FILE: 'This file could not be read as a sheet',
  NO_ROWS: 'The sheet has no rows under its headings',
  NO_NAME_COLUMN: 'The sheet needs a column for the product name',
};

/**
 * The one description shape every imported product gets.
 *
 * Fixed template, not free prose: the same slots in the same order, so two
 * products from the same sheet read alike and a seller can see what the model
 * wrote without hunting for it.
 */
function template({ nameAr, summaryAr, featuresAr, suitsForAr }) {
  const features = featuresAr.length
    ? 'أهم المميزات:\n' + featuresAr.map((line) => '• ' + line).join('\n')
    : '';

  return [nameAr, summaryAr, features, suitsForAr ? 'مناسب لـ: ' + suitsForAr : '']
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 5000);
}

function templateEn({ nameEn, summaryEn, featuresEn, suitsForEn }) {
  const features = featuresEn.length
    ? 'Key features:\n' + featuresEn.map((line) => '• ' + line).join('\n')
    : '';

  return [nameEn, summaryEn, features, suitsForEn ? 'Good for: ' + suitsForEn : '']
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 5000);
}

const normalise = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه');

/**
 * The seller's sheet, turned into products they review before anything is live.
 *
 * Nothing here publishes. Every row a preview returns is a suggestion the seller
 * edits, and every product the commit creates is a draft, which the shop shows
 * only once the seller publishes it from their own products screen.
 */
export function createImportService({ ai, logger, product }) {
  async function categories() {
    return Category.find({ isActive: true }).select('name slug').lean();
  }

  /** The category the seller named, or the one their row's words point at. */
  function guessCategory(row, tree) {
    const wanted = normalise(row.category);
    if (wanted) {
      const exact = tree.find(
        (category) =>
          normalise(category.name?.ar) === wanted ||
          normalise(category.name?.en) === wanted ||
          normalise(category.slug) === wanted,
      );
      if (exact) return exact;

      const partial = tree.find(
        (category) =>
          normalise(category.name?.ar).includes(wanted) ||
          normalise(category.name?.en).includes(wanted),
      );
      if (partial) return partial;
    }

    const haystack = normalise(`${row.name} ${row.notes}`);
    return (
      tree.find((category) => {
        const ar = normalise(category.name?.ar);
        const en = normalise(category.name?.en);
        return (ar && haystack.includes(ar)) || (en && haystack.includes(en));
      }) ?? null
    );
  }

  /** The category the model chose, when it is one of the shop's own. */
  function chosenCategory(suggestion, tree) {
    const chosen = suggestion?.categoryId;
    if (!chosen) return null;

    return tree.find((category) => String(category._id) === chosen) ?? null;
  }

  /**
   * One chunk, and one smaller call when it times out.
   *
   * A timeout means the call was too big or the provider was slow, and the same
   * rows in two halves usually fit, so a timed-out chunk is tried again as two
   * halves, once. A refusal is the service itself: splitting it would only add
   * load, so those rows are marked and the rest of the sheet stops calling.
   */
  async function fillChunk(chunk, choices, maySplit = true) {
    try {
      const suggestions = await ai.fillSheet(chunk, { categories: choices });

      return {
        entries: suggestions.map((suggestion) => ({ suggestion, failure: null })),
        down: false,
      };
    } catch (error) {
      const failure = error?.code === 'AI_TIMEOUT' ? 'AI_TIMEOUT' : 'AI_UNAVAILABLE';

      logger.warn(
        { error: error.message, failure, rows: chunk.length },
        'sheet fill lost a chunk',
      );

      if (failure === 'AI_TIMEOUT' && maySplit && chunk.length > 1) {
        const middle = Math.ceil(chunk.length / 2);
        const left = await fillChunk(chunk.slice(0, middle), choices, false);
        const right = await fillChunk(chunk.slice(middle), choices, false);

        return { entries: [...left.entries, ...right.entries], down: left.down && right.down };
      }

      return {
        entries: chunk.map(() => ({ suggestion: null, failure })),
        down: failure === 'AI_UNAVAILABLE',
      };
    }
  }

  /**
   * Every row's suggestion, and why a row has none.
   *
   * A failed chunk costs its own rows their suggestion, never the file: the
   * rows that were filled stay filled, and each row carries what happened to it
   * so the seller sees which ones the AI did not write instead of a banner that
   * blames the whole service.
   */
  async function fill(items, choices) {
    const entries = [];
    const startedAt = Date.now();
    let down = false;

    for (let start = 0; start < items.length; start += AI_CHUNK) {
      const chunk = items.slice(start, start + AI_CHUNK);
      const outOfTime = Date.now() - startedAt > AI_SHEET_BUDGET_MS;

      if (down || outOfTime) {
        entries.push(
          ...chunk.map(() => ({ suggestion: null, failure: down ? 'AI_UNAVAILABLE' : 'AI_TIMEOUT' })),
        );
        continue;
      }

      const filled = await fillChunk(chunk, choices);
      down = filled.down;
      entries.push(...filled.entries);
    }

    return entries;
  }

  async function preview({ fileName, content }) {
    const buffer = Buffer.from(String(content ?? ''), 'base64');
    const sheet = await readSheet({ fileName, buffer });

    if (sheet.error) {
      throw new AppError(sheet.error, REFUSALS[sheet.error] ?? 'The sheet could not be read');
    }

    const tree = await categories();
    const items = sheet.rows.map((row) => ({
      name: row.cells.name,
      notes: row.cells.notes || '',
      category: row.cells.category || '',
    }));

    // The model can only choose from the shop's real categories, and the list
    // travels once per call rather than once per row.
    const choices = tree.map((category) => ({
      id: String(category._id),
      ar: category.name?.ar ?? '',
      en: category.name?.en ?? '',
    }));

    const suggested = ai.configured
      ? await fill(items, choices)
      : items.map(() => ({ suggestion: null, failure: null }));

    const rows = sheet.rows.map((row, index) => {
      const cells = row.cells;
      const answer = suggested[index] ?? { suggestion: null, failure: null };
      const suggestion = withoutMoneyClaims(answer.suggestion);
      const category = guessCategory(cells, tree) ?? chosenCategory(suggestion, tree);
      const price = poundsToPiasters(cells.price);
      const stock = toCount(cells.stock);
      const issues = [];

      if (!price) issues.push({ code: 'NO_PRICE', message: 'No price in this row' });
      if (!category) issues.push({ code: 'NO_CATEGORY', message: 'No category could be worked out' });
      if (!cells.image) issues.push({ code: 'NO_IMAGE', message: 'This row still needs a photo' });

      const nameAr = cells.name;
      const nameEn = suggestion?.nameEn || '';

      // The seller's own words are theirs. The template is written from the
      // suggestion and offered next to them, never in place of them.
      const generatedAr = suggestion
        ? template({
            nameAr,
            summaryAr: suggestion.summaryAr,
            featuresAr: suggestion.featuresAr,
            suitsForAr: suggestion.suitsForAr,
          })
        : '';
      const typedAr = cells.description || '';

      const descriptionAr =
        typedAr ||
        generatedAr ||
        [nameAr, cells.notes].filter(Boolean).join('\n\n').slice(0, 5000);

      const descriptionEn = suggestion
        ? templateEn({
            nameEn,
            summaryEn: suggestion.summaryEn,
            featuresEn: suggestion.featuresEn,
            suitsForEn: suggestion.suitsForEn,
          })
        : '';

      return {
        rowNumber: row.rowNumber,
        input: {
          name: cells.name,
          price,
          stock,
          category: cells.category || '',
          description: cells.description || '',
          image: cells.image || '',
          notes: cells.notes || '',
        },
        filled: {
          nameAr,
          nameEn,
          descriptionAr,
          descriptionEn,
          // Only when it is a suggestion beside the seller's own text; the
          // screen shows it as an offer, not as the field they will save.
          aiDescriptionAr: typedAr && generatedAr !== typedAr ? generatedAr : '',
          attributes: suggestion?.attributes ?? [],
        },
        // Why the AI wrote nothing here, so the screen can say it on the row
        // instead of blaming the whole service.
        aiStatus: ai.configured
          ? (answer.failure ?? (wrote(suggestion) ? 'filled' : 'empty'))
          : 'off',
        category: category ? { id: String(category._id), name: category.name } : null,
        issues,
      };
    });

    return {
      format: sheet.format,
      truncated: Boolean(sheet.truncated),
      aiUsed: Boolean(ai.configured && rows.some((row) => row.aiStatus === 'filled')),
      rows,
      summary: {
        rows: rows.length,
        needImage: rows.filter((row) => !row.input.image).length,
        needPrice: rows.filter((row) => !row.input.price).length,
        needCategory: rows.filter((row) => !row.category).length,
        aiFailed: rows.filter((row) => ['AI_TIMEOUT', 'AI_UNAVAILABLE'].includes(row.aiStatus))
          .length,
      },
    };
  }

  function skuFor(row, rowNumber) {
    const base = String(row.nameEn || row.nameAr || 'item')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 20);

    return `IMP-${rowNumber}-${base || 'item'}-${randomBytes(2).toString('hex')}`.slice(0, 40);
  }

  /**
   * The row's attributes as the variant stores them: a name and a value, in the
   * seller's language, cut to the limits the product model allows.
   */
  function variantAttributes(attributes) {
    const held = {};

    for (const [name, value] of Object.entries(attributes ?? {})) {
      const key = String(name ?? '').trim().slice(0, 30);
      const text = String(value ?? '').trim().slice(0, 40);

      if (key && text) held[key] = text;
    }

    return held;
  }

  /**
   * Creates the rows the seller kept. A row that fails is reported by its number
   * and the rest still go in: a sheet of forty products must not be all or nothing.
   */
  async function commit({ store, rows }) {
    const created = [];
    const failed = [];

    for (const row of rows) {
      try {
        const productDoc = await product.create({
          store,
          data: {
            name: { ar: row.nameAr, ...(row.nameEn ? { en: row.nameEn } : {}) },
            description: {
              ar: row.descriptionAr,
              ...(row.descriptionEn ? { en: row.descriptionEn } : {}),
            },
            categoryId: row.categoryId,
            variants: [
              {
                sku: skuFor(row, row.rowNumber),
                attributes: variantAttributes(row.attributes),
                price: row.price,
                stock: row.stock ?? 0,
              },
            ],
          },
        });

        created.push({
          rowNumber: row.rowNumber,
          productId: String(productDoc._id),
          nameAr: row.nameAr,
        });
      } catch (error) {
        failed.push({
          rowNumber: row.rowNumber,
          code: error?.code ?? 'FAILED',
          message: error?.message ?? 'This row could not be created',
        });
      }
    }

    return { created, failed };
  }

  return { preview, commit };
}
