import { useAuth } from '../../context/AuthContext';
import { useCopy } from '../../lib/copy';
import { currentUrl, navigate } from '../../lib/router';
import { SignInPage } from '../auth/SignInPage';
import { Button } from '../ui/button';

function NotSeller({ email, onSwitch }) {
  const t = useCopy();

  return (
    <div className="grid min-h-screen place-items-center bg-page px-5">
      <div className="max-w-[460px] rounded-lg border border-line bg-surface p-7 text-center shadow-2">
        <h1 className="font-head text-[19px] font-extrabold text-body">
          {t('bo.gate.sellersOnly')}
        </h1>
        <p className="mt-2 text-[13.5px] text-muted">{t('bo.gate.notSeller', { email })}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button type="button" onClick={() => navigate('/')}>
            {t('bo.gate.backToShop')}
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
 * A convenience, not the guard: every seller route answers 403 to a token that
 * is not a seller's, and the dashboard answers "no store yet" to a seller who
 * has not been approved. This only saves them landing on a screen of zeros.
 */
export function SellerGate({ children }) {
  const t = useCopy();
  const { status, user, signOut } = useAuth();

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-page">
        <p className="text-[13px] text-muted">{t('bo.gate.loadingSession')}</p>
      </div>
    );
  }

  if (status !== 'signed-in') return <SignInPage next={currentUrl()} />;
  if (!user || user.role !== 'seller') {
    return (
      <NotSeller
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
