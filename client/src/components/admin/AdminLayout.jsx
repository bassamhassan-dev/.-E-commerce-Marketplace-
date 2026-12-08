import { useCopy } from '../../lib/copy';
import { BackOfficeLayout } from '../backoffice/BackOfficeLayout';
import { ADMIN_NAV, adminNavItem } from './nav';

/** The marketplace's panel, with the admin's own rail. */
export function AdminLayout(props) {
  const t = useCopy();

  return (
    <BackOfficeLayout
      nav={ADMIN_NAV}
      navItem={adminNavItem}
      brandLine={t('bo.ad.brand')}
      panelName={t('bo.ad.panel')}
      userFallback={t('bo.ad.admin')}
      ariaLabel={t('bo.ad.navAria')}
      bellHref="/admin/orders"
      {...props}
    />
  );
}
