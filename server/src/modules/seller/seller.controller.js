import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeApplication, serializeOverview, serializeStore } from './seller.serializer.js';

export function createSellerController(service) {
  // Only the admin routes may read the payout account number in full; every
  // seller-facing response carries the masked form.
  const sellerPayoutView = (profile) => ({
    accountNumber: service.readPayoutAccountNumber(profile),
  });

  const adminPayoutView = (profile) => ({
    revealAccountNumber: true,
    accountNumber: service.readPayoutAccountNumber(profile),
  });

  return {
    overview: asyncHandler(async (req, res) => {
      const overview = await service.overview({ user: req.user, store: req.store });

      return sendSuccess(res, { overview: serializeOverview(overview) });
    }),

    submitApplication: asyncHandler(async (req, res) => {
      const profile = await service.submitApplication({ user: req.user, data: req.body });

      return sendSuccess(
        res,
        { application: serializeApplication(profile, sellerPayoutView(profile)) },
        { status: 201 },
      );
    }),

    /* The payout destination, on its own route: an approved seller can no longer
       edit the application, and this is the one field they must be able to keep
       current for as long as they sell. */
    changePayout: asyncHandler(async (req, res) => {
      const profile = await service.changePayout({ user: req.user, data: req.body });

      return sendSuccess(res, {
        application: serializeApplication(profile, sellerPayoutView(profile)),
      });
    }),

    getMyApplication: asyncHandler(async (req, res) => {
      const { profile, store } = await service.getMyApplication({ user: req.user });

      return sendSuccess(res, {
        application: serializeApplication(profile, sellerPayoutView(profile)),
        store: serializeStore(store),
      });
    }),

    updateApplication: asyncHandler(async (req, res) => {
      const profile = await service.updateApplication({ user: req.user, data: req.body });

      return sendSuccess(res, {
        application: serializeApplication(profile, sellerPayoutView(profile)),
      });
    }),

    getStore: asyncHandler(async (req, res) => {
      const store = await service.getMyStore({ user: req.user });

      return sendSuccess(res, { store: serializeStore(store) });
    }),

    updateStore: asyncHandler(async (req, res) => {
      const store = await service.updateStore({ user: req.user, data: req.body });

      return sendSuccess(res, { store: serializeStore(store) });
    }),

    updateShipping: asyncHandler(async (req, res) => {
      const store = await service.updateShipping({ user: req.user, data: req.body });

      return sendSuccess(res, { store: serializeStore(store) });
    }),

    updateShippingCompanies: asyncHandler(async (req, res) => {
      const store = await service.updateShippingCompanies({ user: req.user, data: req.body });

      return sendSuccess(res, { store: serializeStore(store) });
    }),

    deactivateStore: asyncHandler(async (req, res) => {
      const store = await service.setOwnStoreStatus({ user: req.user, to: 'deactivated' });

      return sendSuccess(res, { store: serializeStore(store) });
    }),

    reactivateStore: asyncHandler(async (req, res) => {
      const store = await service.setOwnStoreStatus({ user: req.user, to: 'active' });

      return sendSuccess(res, { store: serializeStore(store) });
    }),

    listApplications: asyncHandler(async (req, res) => {
      const { items, meta } = await service.listApplications(req.query);

      return sendSuccess(
        res,
        items.map((item) => serializeApplication(item, adminPayoutView(item))),
        { meta },
      );
    }),

    getApplication: asyncHandler(async (req, res) => {
      const profile = await service.getApplication({ applicationId: req.params.id });

      return sendSuccess(res, {
        application: serializeApplication(profile, adminPayoutView(profile)),
      });
    }),

    approveApplication: asyncHandler(async (req, res) => {
      const { profile, store } = await service.approveApplication({
        admin: req.user,
        applicationId: req.params.id,
      });

      return sendSuccess(res, {
        application: serializeApplication(profile, adminPayoutView(profile)),
        store: serializeStore(store),
      });
    }),

    rejectApplication: asyncHandler(async (req, res) => {
      const profile = await service.rejectApplication({
        admin: req.user,
        applicationId: req.params.id,
        reason: req.body.reason,
      });

      return sendSuccess(res, {
        application: serializeApplication(profile, adminPayoutView(profile)),
      });
    }),

    requestInformation: asyncHandler(async (req, res) => {
      const profile = await service.requestInformation({
        admin: req.user,
        applicationId: req.params.id,
        message: req.body.message,
      });

      return sendSuccess(res, {
        application: serializeApplication(profile, adminPayoutView(profile)),
      });
    }),

    listStores: asyncHandler(async (req, res) => {
      const { items, meta } = await service.listStores(req.query);

      return sendSuccess(res, items.map(serializeStore), { meta });
    }),

    suspendStore: asyncHandler(async (req, res) => {
      const store = await service.suspendStore({
        admin: req.user,
        storeId: req.params.id,
        reason: req.body.reason,
      });

      return sendSuccess(res, { store: serializeStore(store) });
    }),

    reactivateStoreAsAdmin: asyncHandler(async (req, res) => {
      const store = await service.reactivateStoreAsAdmin({
        admin: req.user,
        storeId: req.params.id,
      });

      return sendSuccess(res, { store: serializeStore(store) });
    }),
  };
}
