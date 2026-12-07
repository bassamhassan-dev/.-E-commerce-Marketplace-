import { AppError } from '../../shared/errors/app-error.js';

/**
 * What "ready to be published" means, in one place. Publishing is direct - no
 * approval queue - so this list is the whole quality gate: a listing that cannot
 * be bought must not be visible.
 */
export function publishProblems({ product, category }) {
  const problems = [];

  if (!category || !category.isActive) {
    problems.push('the category is missing or turned off');
  }

  if (product.images.length === 0) {
    problems.push('add at least one image');
  }

  const activeVariants = product.variants.filter((variant) => variant.isActive);

  if (activeVariants.length === 0) {
    problems.push('add at least one variant');
  }

  for (const variant of activeVariants) {
    const label = variant.sku || String(variant._id);

    if (!variant.sku) problems.push(`variant ${label} has no SKU`);
    if (!Number.isInteger(variant.price) || variant.price <= 0) {
      problems.push(`variant ${label} needs a price above zero`);
    }
    if (variant.compareAtPrice && variant.compareAtPrice <= variant.price) {
      problems.push(`variant ${label} has a "before" price that is not higher than its price`);
    }
    if (!Number.isInteger(variant.stock) || variant.stock < 0) {
      problems.push(`variant ${label} has an invalid stock count`);
    }
  }

  return problems;
}

export function assertPublishable({ product, category }) {
  const problems = publishProblems({ product, category });

  if (problems.length > 0) {
    throw new AppError(
      'PRODUCT_NOT_PUBLISHABLE',
      `This product is not ready to be published: ${problems.join('; ')}`,
      { details: problems.map((message) => ({ field: 'product', message })) },
    );
  }
}
