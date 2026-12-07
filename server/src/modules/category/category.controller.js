import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeCategory, serializeCategoryTree } from './category.serializer.js';

export function createCategoryController(service) {
  return {
    tree: asyncHandler(async (_req, res) => {
      const nodes = await service.tree({ withCounts: true });

      return sendSuccess(res, serializeCategoryTree(nodes));
    }),

    getBySlug: asyncHandler(async (req, res) => {
      const { category, children } = await service.getBySlug({ slug: req.params.slug });

      return sendSuccess(res, {
        category: serializeCategory(category),
        children: children.map(serializeCategory),
      });
    }),

    listForAdmin: asyncHandler(async (_req, res) => {
      const categories = await service.list({ includeInactive: true });

      return sendSuccess(res, categories.map(serializeCategory));
    }),

    create: asyncHandler(async (req, res) => {
      const category = await service.create({ admin: req.user, data: req.body });

      return sendSuccess(res, { category: serializeCategory(category) }, { status: 201 });
    }),

    update: asyncHandler(async (req, res) => {
      const category = await service.update({
        admin: req.user,
        categoryId: req.params.id,
        data: req.body,
      });

      return sendSuccess(res, { category: serializeCategory(category) });
    }),

    remove: asyncHandler(async (req, res) => {
      await service.remove({ admin: req.user, categoryId: req.params.id });

      return sendSuccess(res, { deleted: true });
    }),
  };
}
