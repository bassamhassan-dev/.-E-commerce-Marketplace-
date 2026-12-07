export function serializeCategory(category) {
  if (!category) return null;

  return {
    id: String(category._id ?? category.id),
    name: { ar: category.name.ar, en: category.name.en ?? null },
    slug: category.slug,
    parentId: category.parent ? String(category.parent) : null,
    ancestors: (category.ancestors ?? []).map(String),
    depth: category.depth,
    isActive: category.isActive,
    sortOrder: category.sortOrder,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

/** Tree nodes already carry their children, so the shape is built in one pass. */
export function serializeCategoryTree(nodes) {
  return nodes.map((node) => ({
    ...serializeCategory(node),
    children: serializeCategoryTree(node.children ?? []),
  }));
}
