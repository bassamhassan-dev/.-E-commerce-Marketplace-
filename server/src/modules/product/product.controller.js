import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeMovement, serializeProduct, serializeStockRow } from './product.serializer.js';

export function createProductController(service) {
  return {
    // ------------------------------------------------------------- seller
    listMine: asyncHandler(async (req, res) => {
      const { items, meta } = await service.listMine({ store: req.store, ...req.query });

      return sendSuccess(
        res,
        items.map((item) => serializeProduct(item, { audience: 'seller' })),
        { meta },
      );
    }),

    lowStock: asyncHandler(async (req, res) => {
      const { rows, threshold, total } = await service.lowStock({
        store: req.store,
        threshold: req.query.threshold,
        limit: req.query.limit,
      });

      return sendSuccess(res, rows.map(serializeStockRow), { meta: { threshold, total } });
    }),

    create: asyncHandler(async (req, res) => {
      const product = await service.create({ store: req.store, data: req.body });

      return sendSuccess(
        res,
        { product: serializeProduct(product, { audience: 'seller' }) },
        { status: 201 },
      );
    }),

    getMine: asyncHandler(async (req, res) => {
      const product = await service.getMine({ store: req.store, productId: req.params.id });

      return sendSuccess(res, { product: serializeProduct(product, { audience: 'seller' }) });
    }),

    update: asyncHandler(async (req, res) => {
      const product = await service.update({
        store: req.store,
        productId: req.params.id,
        data: req.body,
      });

      return sendSuccess(res, { product: serializeProduct(product, { audience: 'seller' }) });
    }),

    publish: asyncHandler(async (req, res) => {
      const product = await service.publish({ store: req.store, productId: req.params.id });

      return sendSuccess(res, { product: serializeProduct(product, { audience: 'seller' }) });
    }),

    unpublish: asyncHandler(async (req, res) => {
      const product = await service.unpublish({ store: req.store, productId: req.params.id });

      return sendSuccess(res, { product: serializeProduct(product, { audience: 'seller' }) });
    }),

    addVariant: asyncHandler(async (req, res) => {
      const { product } = await service.addVariant({
        user: req.user,
        store: req.store,
        productId: req.params.id,
        data: req.body,
      });

      return sendSuccess(
        res,
        { product: serializeProduct(product, { audience: 'seller' }) },
        { status: 201 },
      );
    }),

    updateVariant: asyncHandler(async (req, res) => {
      const { product } = await service.updateVariant({
        store: req.store,
        productId: req.params.id,
        variantId: req.params.variantId,
        data: req.body,
      });

      return sendSuccess(res, { product: serializeProduct(product, { audience: 'seller' }) });
    }),

    removeVariant: asyncHandler(async (req, res) => {
      const product = await service.removeVariant({
        store: req.store,
        productId: req.params.id,
        variantId: req.params.variantId,
      });

      return sendSuccess(res, { product: serializeProduct(product, { audience: 'seller' }) });
    }),

    setStock: asyncHandler(async (req, res) => {
      const { product, variant, movement } = await service.setStock({
        user: req.user,
        store: req.store,
        productId: req.params.id,
        variantId: req.params.variantId,
        quantity: req.body.quantity,
        note: req.body.note,
      });

      return sendSuccess(res, {
        product: serializeProduct(product, { audience: 'seller' }),
        variantId: String(variant._id),
        stock: variant.stock,
        movement: movement ? serializeMovement(movement) : null,
      });
    }),

    listMovements: asyncHandler(async (req, res) => {
      const { items, meta } = await service.listMovements({
        store: req.store,
        productId: req.params.id,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(res, items.map(serializeMovement), { meta });
    }),

    imageSignature: asyncHandler(async (req, res) => {
      const { upload } = await service.createImageSignature({
        store: req.store,
        productId: req.params.id,
      });

      return sendSuccess(res, { upload });
    }),

    addImage: asyncHandler(async (req, res) => {
      const product = await service.addImage({
        store: req.store,
        productId: req.params.id,
        data: req.body,
      });

      return sendSuccess(
        res,
        { product: serializeProduct(product, { audience: 'seller' }) },
        { status: 201 },
      );
    }),

    removeImage: asyncHandler(async (req, res) => {
      const product = await service.removeImage({
        store: req.store,
        productId: req.params.id,
        publicId: req.query.publicId,
      });

      return sendSuccess(res, { product: serializeProduct(product, { audience: 'seller' }) });
    }),

    // -------------------------------------------------------------- admin
    listForAdmin: asyncHandler(async (req, res) => {
      const { items, meta } = await service.listForAdmin(req.query);

      return sendSuccess(
        res,
        items.map((item) => serializeProduct(item, { audience: 'admin' })),
        { meta },
      );
    }),

    hide: asyncHandler(async (req, res) => {
      const product = await service.hide({
        admin: req.user,
        productId: req.params.id,
        reason: req.body.reason,
      });

      return sendSuccess(res, { product: serializeProduct(product, { audience: 'admin' }) });
    }),

    restore: asyncHandler(async (req, res) => {
      const product = await service.restore({ admin: req.user, productId: req.params.id });

      return sendSuccess(res, { product: serializeProduct(product, { audience: 'admin' }) });
    }),

    // ------------------------------------------------------------- public
    listPublic: asyncHandler(async (req, res) => {
      const { items, meta } = await service.listPublic(req.query);

      return sendSuccess(
        res,
        items.map((item) => serializeProduct(item)),
        { meta },
      );
    }),

    getPublic: asyncHandler(async (req, res) => {
      const product = await service.getPublic({ slug: req.params.slug });

      return sendSuccess(res, { product: serializeProduct(product) });
    }),
  };
}
