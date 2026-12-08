import { AdminMessagesScreen } from './messages/AdminMessagesScreen';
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
      {route.name === 'admin-messages' ? (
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
