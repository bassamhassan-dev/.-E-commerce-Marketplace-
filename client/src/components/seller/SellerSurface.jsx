import { SellerReturnsScreen } from './returns/SellerReturnsScreen';
import { SellerDashboardScreen } from './dashboard/SellerDashboardScreen';
import { OrderScreen } from './orders/OrderScreen';
import { OrdersScreen } from './orders/OrdersScreen';
import { ProductEditorScreen } from './products/ProductEditorScreen';
import { ProductsScreen } from './products/ProductsScreen';
import { SellerImportScreen } from './import/SellerImportScreen';
import { SellerSettingsScreen } from './settings/SellerSettingsScreen';
import { ChatPage } from '../chat/ChatPage';
import { SellerLayout } from './SellerLayout';
import { SellerGate } from './SellerGate';

import { backoffice } from '../../lib/copy/backoffice';
import { sellerImport } from '../../lib/copy/sellerImport';
import { registerCopy } from '../../lib/copy';

/* This screen's words come with its chunk: the storefront carries none of them. */
registerCopy(backoffice, sellerImport);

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
      ) : route.name === 'seller-product-new' ? (
        <ProductEditorScreen />
      ) : route.name === 'seller-product' ? (
        <ProductEditorScreen productId={route.id} />
      ) : route.name === 'seller-returns' ? (
        <SellerReturnsScreen />
      ) : route.name === 'seller-settings' ? (
        <SellerSettingsScreen />
      ) : route.name === 'seller-messages' ? (
        <SellerLayout current="messages">
          <div className="h-[calc(100vh-140px)] min-h-[420px] overflow-hidden">
            <ChatPage conversationId={route.id ?? null} />
          </div>
        </SellerLayout>
      ) : route.name === 'seller-import' ? (
        <SellerImportScreen />
      ) : route.name === 'seller-products' ? (
        <ProductsScreen />
      ) : (
        <SellerDashboardScreen />
      )}
    </SellerGate>
  );
}
