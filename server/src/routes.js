import { Router } from 'express';

import { buildApiDocs } from './docs/openapi.js';
import { createDocsRouter } from './docs/docs.routes.js';
import { sendSuccess } from './shared/utils/response.js';
import { createAiRouter } from './modules/ai/ai.routes.js';
import { createAddressRouter } from './modules/address/address.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createCartRouter } from './modules/cart/cart.routes.js';
import { createCategoryAdminRouter } from './modules/category/category.admin.routes.js';
import { createCategoryRouter } from './modules/category/category.routes.js';
import { createChatRouter } from './modules/chat/chat.routes.js';
import { createCouponAdminRouter } from './modules/coupon/coupon.admin.routes.js';
import { createCouponRouter } from './modules/coupon/coupon.routes.js';
import { createAdminFeedbackRouter } from './modules/feedback/feedback.admin.routes.js';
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
import { createImportRouter } from './modules/import/import.routes.js';
import { createProductRouter } from './modules/product/product.routes.js';
import { createAdminReturnRouter } from './modules/return/return.admin.routes.js';
import { createAdminReviewRouter } from './modules/review/review.admin.routes.js';
import { createReviewRouter } from './modules/review/review.routes.js';
import { createSearchRouter } from './modules/search/search.routes.js';
import { createWishlistRouter } from './modules/wishlist/wishlist.routes.js';
import { createReturnRouter } from './modules/return/return.routes.js';
import { createSellerReturnRouter } from './modules/return/return.seller.routes.js';
import { createSellerAdminRouter } from './modules/seller/seller.admin.routes.js';
import { createSiteSettingsAdminRouter } from './modules/settings/site-settings.admin.routes.js';
import { createSiteSettingsRouter } from './modules/settings/site-settings.routes.js';
import { createSellerRouter } from './modules/seller/seller.routes.js';
import { createStorePublicRouter } from './modules/seller/store.public.routes.js';
import { createUserAdminRouter } from './modules/user/user.admin.routes.js';

/** The API answers "I am here" at its own root. */
function createMetaRouter() {
  const router = Router();

  router.get('/', (_req, res) => {
    sendSuccess(res, { name: 'marketplace-api', status: 'ok' });
  });

  return router;
}

/**
 * Everything under the API prefix, one entry per mount.
 *
 * This table is the only place the surface is listed: it mounts the app, it
 * groups the OpenAPI document into tags, and the docs test walks it to prove
 * every route is documented and every admin route is guarded. Adding a module
 * is one entry here.
 *
 * Order matters where a path could match two routers (`/seller/dashboard`
 * before `/seller`), so entries are mounted top to bottom.
 */
export function createRouteTable({ config, rateLimiters, services }) {
  const table = [
    { path: '', tag: 'Meta', router: createMetaRouter() },
    {
      path: '/auth',
      tag: 'Auth',
      router: createAuthRouter({ service: services.auth, rateLimiters }),
    },
    {
      path: '/categories',
      tag: 'Catalog',
      router: createCategoryRouter({ service: services.category }),
    },
    { path: '/governorates', tag: 'Catalog', router: createGovernoratesRouter() },
    {
      // The type-ahead, and the photo search beside it: both are the same box
      // to the buyer, so they answer on the same path.
      path: '/search',
      tag: 'Catalog',
      router: createSearchRouter({
        service: services.search,
        visualSearch: services.visualSearch,
        rateLimiters,
      }),
    },
    {
      path: '/products',
      tag: 'Catalog',
      router: createProductPublicRouter({ service: services.product }),
    },
    { path: '/stores', tag: 'Catalog', router: createStorePublicRouter() },
    {
      path: '/promos',
      tag: 'Catalog',
      router: createPromoPublicRouter({ service: services.merch }),
    },
    {
      path: '/merch',
      tag: 'Catalog',
      router: createMerchPublicRouter({ service: services.merch }),
    },
    // The site's own words. Public because every visitor reads them.
    {
      path: '/settings',
      tag: 'Catalog',
      router: createSiteSettingsRouter({ service: services.siteSettings }),
    },

    {
      path: '/addresses',
      tag: 'Buyer',
      router: createAddressRouter({ service: services.address }),
    },
    { path: '/cart', tag: 'Buyer', router: createCartRouter({ service: services.cart }) },
    // What a buyer asks about a code before paying; the checkout checks it again.
    {
      path: '/coupons',
      tag: 'Buyer',
      router: createCouponRouter({ service: services.coupon, cart: services.cart }),
    },
    // The order screen carries the buyer's review of it, so the order routes get
    // the review service: one read, one answer, no second request for the screen.
    {
      path: '/orders',
      tag: 'Buyer',
      router: createOrderRouter({ service: services.order, reviews: services.review }),
    },
    { path: '/reviews', tag: 'Buyer', router: createReviewRouter({ service: services.review }) },
    {
      path: '/wishlist',
      tag: 'Buyer',
      router: createWishlistRouter({ service: services.wishlist }),
    },
    {
      path: '/notifications',
      tag: 'Buyer',
      router: createNotificationRouter({ service: services.notification, badges: services.badges }),
    },
    {
      path: '/feedback',
      tag: 'Buyer',
      router: createFeedbackRouter({ service: services.feedback, rateLimiters }),
    },
    {
      path: '/chat',
      tag: 'Chat',
      router: createChatRouter({
        service: services.chat,
        rateLimiters,
        events: services.chatEvents,
      }),
    },

    // The writing service: seller and admin, its own account budget.
    { path: '/ai', tag: 'Seller', router: createAiRouter({ service: services.ai, rateLimiters }) },

    { path: '/returns', tag: 'Buyer', router: createReturnRouter({ service: services.return }) },
    {
      path: '/seller/returns',
      tag: 'Seller',
      router: createSellerReturnRouter({ service: services.return }),
    },
    {
      path: '/admin/returns',
      tag: 'Admin',
      router: createAdminReturnRouter({ service: services.return }),
    },
    {
      // What people write to the site, and what buyers say about what arrived:
      // two doors, because one is a message to answer and one is a review to
      // moderate, and the desk may hold one permission and not the other.
      path: '/admin/messages',
      tag: 'Admin',
      router: createAdminFeedbackRouter({ service: services.feedback }),
    },
    {
      path: '/admin/reviews',
      tag: 'Admin',
      router: createAdminReviewRouter({ service: services.review }),
    },

    // The dashboards first, so each panel's own routes stay one line each below.
    {
      path: '/seller/dashboard',
      tag: 'Seller',
      router: createDashboardSellerRouter({ service: services.dashboardSeller }),
    },
    {
      path: '/seller',
      tag: 'Seller',
      router: createSellerRouter({ service: services.seller, rateLimiters }),
    },
    {
      path: '/seller/products',
      tag: 'Seller',
      router: createProductRouter({ service: services.product }),
    },
    {
      // The seller's own catalog, handed over as a sheet instead of typed in.
      path: '/seller/import',
      tag: 'Seller',
      router: createImportRouter({ service: services.import, rateLimiters }),
    },
    {
      path: '/seller/orders',
      tag: 'Seller',
      router: createSellerOrderRouter({ service: services.order }),
    },
    {
      path: '/seller',
      tag: 'Seller',
      router: createLedgerSellerRouter({ service: services.ledger }),
    },

    {
      path: '/admin/dashboard',
      tag: 'Admin',
      router: createDashboardAdminRouter({ service: services.dashboardAdmin }),
    },
    {
      path: '/admin/coupons',
      tag: 'Admin',
      router: createCouponAdminRouter({ service: services.coupon }),
    },
    {
      path: '/admin/users',
      tag: 'Admin',
      router: createUserAdminRouter({ service: services.userAdmin }),
    },
    {
      path: '/admin/settings',
      tag: 'Admin',
      router: createSiteSettingsAdminRouter({ service: services.siteSettings }),
    },
    { path: '/admin', tag: 'Admin', router: createSellerAdminRouter({ service: services.seller }) },
    {
      path: '/admin/categories',
      tag: 'Admin',
      router: createCategoryAdminRouter({ service: services.category }),
    },
    {
      path: '/admin/products',
      tag: 'Admin',
      router: createProductAdminRouter({ service: services.product }),
    },
    {
      path: '/admin/orders',
      tag: 'Admin',
      router: createAdminOrderRouter({ service: services.order }),
    },
    {
      path: '/admin/promos',
      tag: 'Admin',
      router: createPromoAdminRouter({ service: services.merch }),
    },
    {
      path: '/admin/merch/blocks',
      tag: 'Admin',
      router: createDealBlockAdminRouter({ service: services.merch }),
    },
    {
      path: '/admin/merch/window',
      tag: 'Admin',
      router: createBrandWindowAdminRouter({ service: services.merch }),
    },
    { path: '/admin', tag: 'Admin', router: createLedgerAdminRouter({ service: services.ledger }) },
  ];

  // The document describes the app, so it is built from this table - including
  // its own two routes - at request time, and only when it is switched on.
  if (config.docs.enabled) {
    table.push({
      path: '/docs',
      tag: 'Docs',
      router: createDocsRouter({
        config,
        getDocument: () => buildApiDocs({ config, routeTable: table }).document,
      }),
    });
  }

  return table;
}

/** Mounts a route table on one router, in order. */
export function mountRouteTable(routeTable) {
  const router = Router();

  for (const entry of routeTable) {
    if (entry.path === '') router.use(entry.router);
    else router.use(entry.path, entry.router);
  }

  return router;
}

/** Everything under the API prefix lives here, mounted from the table above. */
export function createRoutes({ config, rateLimiters, services }) {
  return mountRouteTable(createRouteTable({ config, rateLimiters, services }));
}
