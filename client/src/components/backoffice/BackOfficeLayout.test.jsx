import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useToast } from '../../stores/toast';
import { BackOfficeLayout } from './BackOfficeLayout';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { name: 'Cairo Books' }, signOut: vi.fn() }),
}));
vi.mock('../../context/ConfirmContext', () => ({ useConfirm: () => vi.fn() }));
vi.mock('../../lib/copy', () => ({ useCopy: () => (key) => key }));
vi.mock('../../lib/router', () => ({ navigate: vi.fn() }));

const ENTRY = {
  key: 'settings',
  route: '/seller/settings',
  label: 'bo.nav.settings',
  Icon: () => null,
};
const NAV = [{ id: 'shop', label: 'bo.nav.group.shop', items: [ENTRY] }];

const renderPanel = () =>
  render(
    <BackOfficeLayout
      nav={NAV}
      navItem={() => ENTRY}
      brandLine="bo.panel.sellerBrand"
      panelName="Seller"
      userFallback="Seller"
      ariaLabel="seller"
      current="settings"
    >
      <p>settings</p>
    </BackOfficeLayout>,
  );

/* The panel is a surface of its own, so it needs a toast host of its own: every
   "saved" and "did not save" on the seller's settings was raised into a store
   nothing in the panel was reading. */
describe('the panel shell', () => {
  beforeEach(() => {
    useToast.setState({ message: '' });
  });

  it('shows the line a panel screen raises', () => {
    renderPanel();

    expect(screen.queryByRole('status')).toBeNull();

    act(() => useToast.getState().show('بيانات المتجر اتحدثت.'));

    expect(screen.getByRole('status').textContent).toContain('بيانات المتجر اتحدثت.');
  });

  it('floats the line over the page, not inside the content column', () => {
    renderPanel();
    act(() => useToast.getState().show('That did not save, try again.'));

    expect(screen.getByRole('status').className).toContain('fixed');
  });
});
