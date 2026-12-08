import { randomBytes } from 'node:crypto';

import { AppError } from '../../shared/errors/app-error.js';
import { Category } from '../category/category.model.js';
import { poundsToPiasters, readSheet, toCount } from './sheet.js';

/** Rows per provider call: one long call fails whole, and takes every row with it. */
const AI_CHUNK = 8;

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

  async function fill(items) {
    const filled = [];

    for (let start = 0; start < items.length; start += AI_CHUNK) {
      const chunk = items.slice(start, start + AI_CHUNK);

      try {
        filled.push(...(await ai.fillSheet(chunk)));
      } catch (error) {
        // One failed chunk costs its own rows their suggestion, not the file.
        logger.warn({ error: error.message, start }, 'sheet fill skipped a chunk');
        filled.push(...chunk.map(() => null));
      }
    }

    return filled;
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

    const suggested = ai.configured ? await fill(items) : items.map(() => null);

    const rows = sheet.rows.map((row, index) => {
      const cells = row.cells;
      const suggestion = suggested[index] ?? null;
      const category = guessCategory(cells, tree);
      const price = poundsToPiasters(cells.price);
      const stock = toCount(cells.stock);
      const issues = [];

      if (!price) issues.push({ code: 'NO_PRICE', message: 'No price in this row' });
      if (!category) issues.push({ code: 'NO_CATEGORY', message: 'No category could be worked out' });
      if (!cells.image) issues.push({ code: 'NO_IMAGE', message: 'This row still needs a photo' });

      const nameAr = cells.name;
      const nameEn = suggestion?.nameEn || '';

      // With no key, or a chunk the provider refused, the row still comes back
      // with what the seller typed in it: the screen works, it just does not
      // write for them.
      const descriptionAr = suggestion
        ? template({
            nameAr,
            summaryAr: suggestion.summaryAr,
            featuresAr: suggestion.featuresAr,
            suitsForAr: suggestion.suitsForAr,
          })
        : [nameAr, cells.description, cells.notes].filter(Boolean).join('\n\n').slice(0, 5000);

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
          attributes: suggestion?.attributes ?? [],
        },
        category: category ? { id: String(category._id), name: category.name } : null,
        issues,
      };
    });

    return {
      format: sheet.format,
      truncated: Boolean(sheet.truncated),
      aiUsed: Boolean(ai.configured && suggested.some(Boolean)),
      rows,
      summary: {
        rows: rows.length,
        needImage: rows.filter((row) => !row.input.image).length,
        needPrice: rows.filter((row) => !row.input.price).length,
        needCategory: rows.filter((row) => !row.category).length,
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
