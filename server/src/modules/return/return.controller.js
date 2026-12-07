import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeReturn } from './return.serializer.js';

function meta(page, limit, total) {
  return { page, limit, total, pages: Math.ceil(total / limit) || 0 };
}

export function createReturnController(service) {
  return {
    open: asyncHandler(async (req, res) => {
      const request = await service.open({ user: req.user, ...req.body });

      return sendSuccess(res, { return: serializeReturn(request) }, { status: 201 });
    }),

    listMine: asyncHandler(async (req, res) => {
      const { items, total } = await service.listMine({
        user: req.user,
        status: req.query.status,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(
        res,
        { returns: items.map(serializeReturn) },
        { meta: meta(req.query.page, req.query.limit, total) },
      );
    }),

    getMine: asyncHandler(async (req, res) => {
      const request = await service.getMine({ user: req.user, returnId: req.params.id });

      return sendSuccess(res, { return: serializeReturn(request) });
    }),

    escalate: asyncHandler(async (req, res) => {
      const request = await service.escalate({
        user: req.user,
        returnId: req.params.id,
        note: req.body.note,
      });

      return sendSuccess(res, { return: serializeReturn(request) });
    }),
  };
}

export function createSellerReturnController(service) {
  return {
    list: asyncHandler(async (req, res) => {
      const { items, total } = await service.listForStore({
        store: req.store,
        status: req.query.status,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(
        res,
        { returns: items.map(serializeReturn) },
        { meta: meta(req.query.page, req.query.limit, total) },
      );
    }),

    get: asyncHandler(async (req, res) => {
      const request = await service.getForStore({ store: req.store, returnId: req.params.id });

      return sendSuccess(res, { return: serializeReturn(request) });
    }),

    decide: asyncHandler(async (req, res) => {
      const request = await service.decide({
        returnId: req.params.id,
        store: req.store,
        actor: req.user,
        role: 'seller',
        decision: req.body.decision,
        note: req.body.note,
      });

      return sendSuccess(res, { return: serializeReturn(request) });
    }),

    recordRefund: asyncHandler(async (req, res) => {
      const request = await service.recordRefund({
        returnId: req.params.id,
        store: req.store,
        actor: req.user,
        amount: req.body.amount,
        method: req.body.method,
        reference: req.body.reference,
        proofNote: req.body.proofNote,
      });

      return sendSuccess(res, { return: serializeReturn(request) });
    }),
  };
}

export function createAdminReturnController(service) {
  return {
    list: asyncHandler(async (req, res) => {
      const { items, total } = await service.listForAdmin({
        status: req.query.status,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(
        res,
        { returns: items.map(serializeReturn) },
        { meta: meta(req.query.page, req.query.limit, total) },
      );
    }),

    get: asyncHandler(async (req, res) => {
      const request = await service.getForAdmin({ returnId: req.params.id });

      return sendSuccess(res, { return: serializeReturn(request) });
    }),

    decide: asyncHandler(async (req, res) => {
      const request = await service.decide({
        returnId: req.params.id,
        actor: req.user,
        role: 'admin',
        decision: req.body.decision,
        note: req.body.note,
      });

      return sendSuccess(res, { return: serializeReturn(request) });
    }),

    verifyRefund: asyncHandler(async (req, res) => {
      const request = await service.verifyRefund({
        returnId: req.params.id,
        actor: req.user,
        approved: req.body.approved,
        note: req.body.note,
      });

      return sendSuccess(res, { return: serializeReturn(request) });
    }),
  };
}
