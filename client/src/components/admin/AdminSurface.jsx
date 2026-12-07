import { AdminGate } from './AdminGate';
import { BlockEditor } from './BlockEditor';
import { BlockScreen } from './BlockScreen';
import { PromoEditor } from './PromoEditor';
import { PromoScreen } from './PromoScreen';
import { DashboardScreen } from './dashboard/DashboardScreen';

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
      {route.name === 'admin-dashboard' ? (
        <DashboardScreen />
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
