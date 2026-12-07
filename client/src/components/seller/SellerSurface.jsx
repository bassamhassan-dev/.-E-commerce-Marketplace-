import { SellerDashboardScreen } from './dashboard/SellerDashboardScreen';
import { SellerGate } from './SellerGate';

/**
 * The shop's panel, routed in one place.
 *
 * `App` decides that a seller's address is a second app with its own chrome;
 * this decides which screen inside it, and holds the gate around all of them.
 */
export function SellerSurface() {
  return (
    <SellerGate>
      <SellerDashboardScreen />
    </SellerGate>
  );
}
