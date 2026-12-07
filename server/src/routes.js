import { Router } from 'express';

import { createAiRouter } from './modules/ai/ai.routes.js';
import { createAddressRouter } from './modules/address/address.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createCartRouter } from './modules/cart/cart.routes.js';
import { createCategoryAdminRouter } from './modules/category/category.admin.routes.js';
import { createCategoryRouter } from './modules/category/category.routes.js';
import { createChatRouter } from './modules/chat/chat.routes.js';
import { createCouponAdminRouter } from './modules/coupon/coupon.admin.routes.js';
import { createCouponRouter } from './modules/coupon/coupon.routes.js';
import { createFeedbackRouter } from './modules/feedback/feedback.routes.js';
import { createDashboardAdminRouter } from './modules/dashboard/dashboard.admin.routes.js';
import { createDashboardSellerRouter } from './modules/dashboard/dashboard.seller.routes.js';
import { createGovernoratesRouter } from './modules/geo/governorates.routes.js';
import { createLedgerAdminRouter } from './modules/ledger/ledger.admin.routes.js';
import { createLedgerSellerRouter } from './modules/ledger/ledger.seller.routes.js';
import {
  createBrandWindowAdminRouter,
  createDealBlockAdminRouter,
  createPromoAdminRouter,
} from './modules/merch/merch.admin.routes.js';
import { createMerchPublicRouter, createPromoPublicRouter } from './modules/merch/merch.routes.js';
import { createNotificationRouter } from './modules/notification/notification.routes.js';
import { createAdminOrderRouter } from './modules/order/order.admin.routes.js';
import { createOrderRouter } from './modules/order/order.routes.js';
import { createSellerOrderRouter } from './modules/order/order.seller.routes.js';
import { createProductAdminRouter } from './modules/product/product.admin.routes.js';
import { createProductPublicRouter } from './modules/product/product.public.routes.js';
import { createProductRouter } from './modules/product/product.routes.js';
import { createAdminReturnRouter } from './modules/return/return.admin.routes.js';
import { createReviewRouter } from './modules/review/review.routes.js';
import { createReturnRouter } from './modules/return/return.routes.js';
import { createSearchRouter } from './modules/search/search.routes.js';
import { createSellerReturnRouter } from './modules/return/return.seller.routes.js';
import { createSellerAdminRouter } from './modules/seller/seller.admin.routes.js';
import { createSiteSettingsAdminRouter } from './modules/settings/site-settings.admin.routes.js';
import { createSiteSettingsRouter } from './modules/settings/site-settings.routes.js';
import { createSellerRouter } from './modules/seller/seller.routes.js';
import { createStorePublicRouter } from './modules/seller/store.public.routes.js';
import { createUserAdminRouter } from './modules/user/user.admin.routes.js';

/**
 * Everything under the API prefix lives here.
 * Modules are mounted one line each, so the surface stays readable.
 */
export function createRoutes({ rateLimiters, services }) {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ data: { name: 'marketplace-api', status: 'ok' } });
  });

  router.use('/auth', createAuthRouter({ service: services.auth, rateLimiters }));
  router.use('/categories', createCategoryRouter({ service: services.category }));
  router.use('/governorates', createGovernoratesRouter());
  router.use('/search', createSearchRouter({ service: services.search }));
  router.use('/products', createProductPublicRouter({ service: services.product }));
  router.use('/stores', createStorePublicRouter());
  router.use('/promos', createPromoPublicRouter({ service: services.merch }));
  router.use('/merch', createMerchPublicRouter({ service: services.merch }));
  // The site's own words. Public because every visitor reads them.
  router.use('/settings', createSiteSettingsRouter({ service: services.siteSettings }));

  router.use('/addresses', createAddressRouter({ service: services.address }));
  router.use('/cart', createCartRouter({ service: services.cart }));
  // What a buyer asks about a code before paying; the checkout checks it again.
  router.use('/coupons', createCouponRouter({ service: services.coupon, cart: services.cart }));
  // The order screen carries the buyer's review of it, so the order routes get
  // the review service: one read, one answer, no second request for the screen.
  router.use('/orders', createOrderRouter({ service: services.order, reviews: services.review }));
  router.use('/reviews', createReviewRouter({ service: services.review }));
  router.use('/notifications', createNotificationRouter({ service: services.notification }));
  router.use('/feedback', createFeedbackRouter({ service: services.feedback, rateLimiters }));
  router.use(
    '/chat',
    createChatRouter({ service: services.chat, rateLimiters, events: services.chatEvents }),
  );

  // The writing service: seller and admin, its own account budget.
  router.use('/ai', createAiRouter({ service: services.ai, rateLimiters }));

  router.use('/returns', createReturnRouter({ service: services.return }));
  router.use('/seller/returns', createSellerReturnRouter({ service: services.return }));
  router.use('/admin/returns', createAdminReturnRouter({ service: services.return }));

  // The dashboards first, so each panel's own routes stay one line each below.
  router.use(
    '/seller/dashboard',
    createDashboardSellerRouter({ service: services.dashboardSeller }),
  );
  router.use('/seller', createSellerRouter({ service: services.seller }));
  router.use('/seller/products', createProductRouter({ service: services.product }));
  router.use('/seller/orders', createSellerOrderRouter({ service: services.order }));
  router.use('/seller', createLedgerSellerRouter({ service: services.ledger }));

  router.use('/admin/dashboard', createDashboardAdminRouter({ service: services.dashboardAdmin }));
  router.use('/admin/coupons', createCouponAdminRouter({ service: services.coupon }));
  router.use('/admin/users', createUserAdminRouter({ service: services.userAdmin }));
  router.use('/admin', createSellerAdminRouter({ service: services.seller }));
  router.use('/admin/categories', createCategoryAdminRouter({ service: services.category }));
  router.use('/admin/products', createProductAdminRouter({ service: services.product }));
  router.use('/admin/orders', createAdminOrderRouter({ service: services.order }));
  router.use('/admin/promos', createPromoAdminRouter({ service: services.merch }));
  router.use('/admin/settings', createSiteSettingsAdminRouter({ service: services.siteSettings }));
  router.use('/admin/merch/blocks', createDealBlockAdminRouter({ service: services.merch }));
  router.use('/admin/merch/window', createBrandWindowAdminRouter({ service: services.merch }));
  router.use('/admin', createLedgerAdminRouter({ service: services.ledger }));

  return router;
}
