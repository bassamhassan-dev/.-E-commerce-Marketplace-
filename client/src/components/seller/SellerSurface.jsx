import { SellerDashboardScreen } from './dashboard/SellerDashboardScreen';
import { OrderScreen } from './orders/OrderScreen';
import { OrdersScreen } from './orders/OrdersScreen';
import { ProductsScreen } from './products/ProductsScreen';
import { SellerGate } from './SellerGate';

/**
 * The shop's panel, routed in one place.
 *
 * `App` decides that a seller's address is a second app with its own chrome;
 * this decides which screen inside it, and holds the gate around all of them.
 */
export function SellerSurface({ route }) {
  return (
    <SellerGate>
      {route.name === 'seller-orders' ? (
        <OrdersScreen />
      ) : route.name === 'seller-order' ? (
        <OrderScreen orderId={route.id} />
      ) : route.name === 'seller-products' ? (
        <ProductsScreen />
      ) : (
        <SellerDashboardScreen />
      )}
    </SellerGate>
  );
}
