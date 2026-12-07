import { BackOfficeLayout } from '../backoffice/BackOfficeLayout';
import { SELLER_NAV, sellerNavItem } from './nav';

/** The shop's own panel: the same furniture as the market's, with the seller's rail. */
export function SellerLayout(props) {
  return (
    <BackOfficeLayout
      nav={SELLER_NAV}
      navItem={sellerNavItem}
      brandLine="لوحة البائع"
      panelName="لوحة بائع دكان"
      userFallback="بائع"
      ariaLabel="أقسام لوحة البائع"
      {...props}
    />
  );
}
