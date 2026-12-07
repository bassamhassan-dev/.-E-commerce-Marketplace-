import { randomBytes } from 'node:crypto';

import { AppError } from '../../shared/errors/app-error.js';
import { slugify } from '../../shared/utils/slug.js';
import { recordAuditEntry } from '../audit/audit-log.service.js';
import { Product } from '../product/product.model.js';
import { PRODUCT_STATUS } from '../product/product.states.js';
import { STORE_STATUS } from '../seller/seller.states.js';
import { Store } from '../seller/store.model.js';
import { Category, MAX_CATEGORY_DEPTH } from './category.model.js';

function idsOf(values) {
  return values.map((value) => String(value));
}

export function createCategoryService({ logger, productsInCategory }) {
  async function uniqueSlug(name) {
    const base = slugify(name?.en) || slugify(name?.ar) || 'category';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = attempt === 0 ? base : `${base}-${randomBytes(2).toString('hex')}`;
      const taken = await Category.exists({ slug: candidate });
      if (!taken) return candidate;
    }

    throw new AppError('INTERNAL_ERROR', 'Could not allocate a category slug');
  }

  async function findParent(parentId) {
    if (!parentId) return null;

    const parent = await Category.findById(parentId);
    if (!parent) throw new AppError('NOT_FOUND', 'Parent category not found');

    return parent;
  }

  async function create({ admin, data }) {
    const parent = await findParent(data.parentId);
    const depth = parent ? parent.depth + 1 : 0;

    if (depth > MAX_CATEGORY_DEPTH) {
      throw new AppError(
        'CATEGORY_DEPTH_EXCEEDED',
        `Categories go three levels deep; "${parent.name.ar}" is already the last level`,
      );
    }

    if (data.slug) {
      const taken = await Category.exists({ slug: data.slug });
      if (taken) throw new AppError('DUPLICATE_KEY', `The slug "${data.slug}" is already taken`);
    }

    const category = await Category.create({
      name: data.name,
      slug: data.slug ?? (await uniqueSlug(data.name)),
      parent: parent?._id ?? null,
      ancestors: parent ? [...parent.ancestors, parent._id] : [],
      depth,
      isActive: data.isActive ?? true,
      sortOrder: data.sortOrder ?? 0,
    });

    await recordAuditEntry({
      actor: admin,
      action: 'category.create',
      resourceType: 'Category',
      resourceId: category._id,
      metadata: { slug: category.slug, parent: parent?.slug ?? null },
    });

    return category;
  }

  /**
   * Moving a category rewrites the materialized path of its whole subtree, so
   * every descendant keeps a correct `ancestors` list and depth.
   */
  async function move({ category, parentId }) {
    const parent = await findParent(parentId);
    const sameParent = String(category.parent ?? '') === String(parent?._id ?? '');

    if (sameParent) return category;

    if (
      parent &&
      (String(parent._id) === String(category._id) ||
        idsOf(parent.ancestors).includes(String(category._id)))
    ) {
      throw new AppError(
        'CATEGORY_MOVE_NOT_ALLOWED',
        'A category cannot be moved under itself or one of its children',
      );
    }

    const nextAncestors = parent ? [...parent.ancestors, parent._id] : [];
    const nextDepth = nextAncestors.length;

    const descendants = await Category.find({ ancestors: category._id });
    const deepest = descendants.reduce(
      (max, child) => Math.max(max, child.depth - category.depth),
      0,
    );

    if (nextDepth + deepest > MAX_CATEGORY_DEPTH) {
      throw new AppError(
        'CATEGORY_DEPTH_EXCEEDED',
        'That move would push a subcategory past the third level',
      );
    }

    const oldPathLength = category.ancestors.length + 1;

    for (const child of descendants) {
      const tail = child.ancestors.slice(oldPathLength);
      child.ancestors = [...nextAncestors, category._id, ...tail];
      child.depth = child.ancestors.length;
      await child.save();
    }

    category.parent = parent?._id ?? null;
    category.ancestors = nextAncestors;
    category.depth = nextDepth;

    return category;
  }

  async function update({ admin, categoryId, data }) {
    const category = await Category.findById(categoryId);
    if (!category) throw new AppError('NOT_FOUND', 'Category not found');

    if (data.name !== undefined) category.name = data.name;
    if (data.sortOrder !== undefined) category.sortOrder = data.sortOrder;
    if (data.isActive !== undefined) category.isActive = data.isActive;

    if (data.slug !== undefined && data.slug !== category.slug) {
      const taken = await Category.exists({ slug: data.slug, _id: { $ne: category._id } });
      if (taken) throw new AppError('DUPLICATE_KEY', `The slug "${data.slug}" is already taken`);
      category.slug = data.slug;
    }

    if (data.parentId !== undefined) {
      await move({ category, parentId: data.parentId });
    }

    await category.save();

    await recordAuditEntry({
      actor: admin,
      action: 'category.update',
      resourceType: 'Category',
      resourceId: category._id,
      metadata: { slug: category.slug, isActive: category.isActive },
    });

    return category;
  }

  async function remove({ admin, categoryId }) {
    const category = await Category.findById(categoryId);
    if (!category) throw new AppError('NOT_FOUND', 'Category not found');

    if (await Category.exists({ parent: category._id })) {
      throw new AppError('CATEGORY_HAS_CHILDREN', 'Move or delete the subcategories first');
    }

    if (await productsInCategory(category._id)) {
      throw new AppError('CATEGORY_HAS_PRODUCTS', 'Move the products to another category first');
    }

    await category.deleteOne();

    await recordAuditEntry({
      actor: admin,
      action: 'category.delete',
      resourceType: 'Category',
      resourceId: category._id,
      metadata: { slug: category.slug },
    });

    logger.info({ categoryId: String(category._id) }, 'category deleted');
  }

  async function list({ includeInactive = false } = {}) {
    const filter = includeInactive ? {} : { isActive: true };

    return Category.find(filter).sort({ depth: 1, sortOrder: 1, 'name.ar': 1 });
  }

  /**
   * How many published products sit under each category: counted where the
   * products are, then rolled up through `ancestors` so a parent carries its
   * whole subtree. A category nobody can buy anything in has no business in the
   * nav, so the menu reads this instead of guessing from `isActive`.
   */
  async function publishedProductCounts() {
    const activeStores = await Store.distinct('_id', { status: STORE_STATUS.ACTIVE });

    const rows = await Product.aggregate([
      { $match: { status: PRODUCT_STATUS.PUBLISHED, store: { $in: activeStores } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);

    return new Map(rows.map((row) => [String(row._id), row.count]));
  }

  /** The same rows as `list`, nested for a menu. */
  async function tree({ withCounts = false } = {}) {
    const categories = await list();
    const byId = new Map(
      categories.map((category) => [
        String(category._id),
        { ...category.toObject(), children: [] },
      ]),
    );
    const roots = [];

    for (const node of byId.values()) {
      const parent = node.parent ? byId.get(String(node.parent)) : null;
      if (parent) parent.children.push(node);
      else roots.push(node);
    }

    if (!withCounts) return roots;

    const own = await publishedProductCounts();
    const totals = new Map();

    for (const category of categories) {
      const count = own.get(String(category._id)) ?? 0;
      if (count === 0) continue;

      for (const id of [category._id, ...category.ancestors]) {
        const key = String(id);
        totals.set(key, (totals.get(key) ?? 0) + count);
      }
    }

    const attach = (nodes) => {
      for (const node of nodes) {
        node.productCount = totals.get(String(node._id)) ?? 0;
        attach(node.children);
      }
    };

    attach(roots);

    return roots;
  }

  async function getBySlug({ slug, includeInactive = false }) {
    const category = await Category.findOne({ slug });
    if (!category) throw new AppError('NOT_FOUND', 'Category not found');
    if (!category.isActive && !includeInactive) {
      throw new AppError('NOT_FOUND', 'Category not found');
    }

    const children = await Category.find({
      parent: category._id,
      ...(includeInactive ? {} : { isActive: true }),
    }).sort({ sortOrder: 1, 'name.ar': 1 });

    return { category, children };
  }

  /** The category itself plus every category under it, for catalog filters. */
  async function subtreeIds(categoryId) {
    const descendants = await Category.find({ ancestors: categoryId }).distinct('_id');

    return [categoryId, ...descendants];
  }

  return { create, update, remove, list, tree, getBySlug, subtreeIds };
}
