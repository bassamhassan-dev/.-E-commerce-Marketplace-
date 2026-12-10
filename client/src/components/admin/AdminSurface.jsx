import { AdminApplicationsScreen } from './applications/AdminApplicationsScreen';
import { AdminMessagesScreen } from './messages/AdminMessagesScreen';
import { AdminProductsScreen } from './products/AdminProductsScreen';
import { AdminReturnsScreen } from './returns/AdminReturnsScreen';
import { AdminOrderScreen } from './orders/AdminOrderScreen';
import { AdminOrdersScreen } from './orders/AdminOrdersScreen';
import { AdminGate } from './AdminGate';
import { BrandWindowPanel } from './BrandWindowPanel';
import { BlockEditor } from './BlockEditor';
import { BlockScreen } from './BlockScreen';
import { CouponScreen } from './CouponScreen';
import { UsersScreen } from './UsersScreen';
import { PromoEditor } from './PromoEditor';
import { PromoScreen } from './PromoScreen';
import { DashboardScreen } from './dashboard/DashboardScreen';
import { SiteSettingsScreen } from './SiteSettingsScreen';

import { backoffice } from '../../lib/copy/backoffice';
import { registerCopy } from '../../lib/copy';

/* This screen's words come with its chunk: the storefront carries none of them. */
registerCopy(backoffice);

/**
 * The panel, routed in one place.
 *
 * `App` decides that the admin surface is a second app with its own chrome;
 * this decides which screen inside it. Adding a screen is one line here and one
 * entry in `nav.js`, and neither of them touches the storefront.
 */
export function AdminSurface({ route }) {
  return (
    <AdminGate>
      {route.name === 'admin-applications' ? (
        <AdminApplicationsScreen />
      ) : route.name === 'admin-application' ? (
        <AdminApplicationsScreen focusId={route.id} />
      ) : route.name === 'admin-returns' ? (
        <AdminReturnsScreen />
      ) : route.name === 'admin-return' ? (
        <AdminReturnsScreen focusId={route.id} />
      ) : route.name === 'admin-products' ? (
        <AdminProductsScreen />
      ) : route.name === 'admin-product' ? (
        <AdminProductsScreen focusId={route.id} />
      ) : route.name === 'admin-messages' ? (
        <AdminMessagesScreen />
      ) : route.name === 'admin-orders' ? (
        <AdminOrdersScreen />
      ) : route.name === 'admin-order' ? (
        <AdminOrderScreen orderId={route.id} />
      ) : route.name === 'admin-settings' ? (
        <SiteSettingsScreen />
      ) : route.name === 'admin-window' ? (
        <BrandWindowPanel />
      ) : route.name === 'admin-dashboard' ? (
        <DashboardScreen />
      ) : route.name === 'admin-coupons' ? (
        <CouponScreen />
      ) : route.name === 'admin-users' ? (
        <UsersScreen />
      ) : route.name === 'admin-blocks' ? (
        route.create ? (
          <BlockEditor />
        ) : route.id ? (
          <BlockEditor blockId={route.id} />
        ) : (
          <BlockScreen />
        )
      ) : route.create ? (
        <PromoEditor />
      ) : route.id ? (
        <PromoEditor promoId={route.id} />
      ) : (
        <PromoScreen />
      )}
    </AdminGate>
  );
}
