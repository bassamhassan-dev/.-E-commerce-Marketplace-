import { useCopy } from '../../lib/copy';
import { BackOfficeLayout } from '../backoffice/BackOfficeLayout';
import { SELLER_NAV, sellerNavItem } from './nav';

/** The shop's own panel: the same furniture as the market's, with the seller's rail. */
export function SellerLayout(props) {
  const t = useCopy();

  return (
    <BackOfficeLayout
      nav={SELLER_NAV}
      navItem={sellerNavItem}
      brandLine={t('bo.panel.seller')}
      panelName={t('bo.panel.sellerTitle')}
      userFallback={t('bo.panel.sellerRole')}
      ariaLabel={t('bo.rail.seller')}
      bellHref="/seller/orders"
      {...props}
    />
  );
}
