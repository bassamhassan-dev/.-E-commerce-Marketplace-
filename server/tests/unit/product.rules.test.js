import { describe, expect, it } from 'vitest';

import { publishProblems } from '../../src/modules/product/product.rules.js';

function fakeProduct(overrides = {}) {
  return {
    images: [{ publicId: 'a', url: 'https://example.com/a.jpg' }],
    variants: [{ sku: 'SKU-1', price: 10_000, stock: 3, isActive: true }],
    ...overrides,
  };
}

const activeCategory = { isActive: true };

describe('publish rules', () => {
  it('passes a complete product', () => {
    expect(publishProblems({ product: fakeProduct(), category: activeCategory })).toEqual([]);
  });

  it('needs an active category', () => {
    expect(publishProblems({ product: fakeProduct(), category: null })).toContain(
      'the category is missing or turned off',
    );
    expect(publishProblems({ product: fakeProduct(), category: { isActive: false } })).toContain(
      'the category is missing or turned off',
    );
  });

  it('needs at least one image', () => {
    expect(
      publishProblems({ product: fakeProduct({ images: [] }), category: activeCategory }),
    ).toEqual(['add at least one image']);
  });

  it('needs at least one active variant', () => {
    expect(
      publishProblems({ product: fakeProduct({ variants: [] }), category: activeCategory }),
    ).toContain('add at least one variant');
    expect(
      publishProblems({
        product: fakeProduct({
          variants: [{ sku: 'SKU-1', price: 10_000, stock: 3, isActive: false }],
        }),
        category: activeCategory,
      }),
    ).toContain('add at least one variant');
  });

  it('needs a price above zero on every active variant', () => {
    const problems = publishProblems({
      product: fakeProduct({
        variants: [{ sku: 'SKU-1', price: 0, stock: 1, isActive: true }],
      }),
      category: activeCategory,
    });

    expect(problems).toContain('variant SKU-1 needs a price above zero');
  });

  it('refuses a "before" price that is not higher than the price', () => {
    const problems = publishProblems({
      product: fakeProduct({
        variants: [{ sku: 'SKU-1', price: 5000, compareAtPrice: 5000, stock: 1, isActive: true }],
      }),
      category: activeCategory,
    });

    expect(problems).toContain(
      'variant SKU-1 has a "before" price that is not higher than its price',
    );
  });

  it('collects every problem, not just the first', () => {
    const problems = publishProblems({
      product: fakeProduct({ images: [], variants: [] }),
      category: null,
    });

    expect(problems).toHaveLength(3);
  });
});
