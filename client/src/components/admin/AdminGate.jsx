import { useAuth } from '../../context/AuthContext';
import { useCopy } from '../../lib/copy';
import { currentUrl, navigate } from '../../lib/router';
import { SignInPage } from '../auth/SignInPage';
import { Button } from '../ui/button';

function NotAdmin({ email, onSwitch }) {
  const t = useCopy();

  return (
    <div className="grid min-h-screen place-items-center bg-page px-5">
      <div className="max-w-[460px] rounded-lg border border-line bg-surface p-7 text-center shadow-2">
        <h1 className="font-head text-[19px] font-extrabold text-body">{t('bo.ad.notAdminTitle')}</h1>
        <p className="mt-2 text-[13.5px] text-muted">{t('bo.ad.notAdminBody', { email })}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button type="button" onClick={() => navigate('/')}>
            {t('bo.ad.backToShop')}
          </Button>
          <Button type="button" variant="outline" onClick={onSwitch}>
            {t('bo.gate.switchAccount')}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Who gets in, and what they see when they do not.
 *
 * This is a convenience, not the guard: every admin route on the server answers
 * 403 to a token that is not an admin's, and the screens say so when they get
 * one. Here it only saves an admin from landing on a screen of empty boxes.
 */
export function AdminGate({ children }) {
  const t = useCopy();
  const { status, user, signOut } = useAuth();

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-page">
        <p className="text-[13px] text-muted">{t('bo.ad.loadingSession')}</p>
      </div>
    );
  }

  if (status !== 'signed-in') return <SignInPage next={currentUrl()} />;
  if (!user || user.role !== 'admin') {
    return (
      <NotAdmin
        email={user?.email ?? ''}
        onSwitch={async () => {
          await signOut();
          navigate('/signin?next=' + encodeURIComponent(currentUrl()));
        }}
      />
    );
  }

  return children;
}
