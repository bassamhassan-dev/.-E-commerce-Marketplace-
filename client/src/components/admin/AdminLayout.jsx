import { BackOfficeLayout } from '../backoffice/BackOfficeLayout';
import { ADMIN_NAV, adminNavItem } from './nav';

/** The marketplace's panel, with the admin's own rail. */
export function AdminLayout(props) {
  return (
    <BackOfficeLayout
      nav={ADMIN_NAV}
      navItem={adminNavItem}
      brandLine="لوحة تحكم السوق"
      panelName="لوحة تحكم دكان"
      userFallback="أدمن"
      ariaLabel="أقسام لوحة التحكم"
      {...props}
    />
  );
}
