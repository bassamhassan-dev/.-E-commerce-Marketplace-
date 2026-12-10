import { useAuth } from '../../context/AuthContext';
import { useCopy } from '../../lib/copy';
import { navigate } from '../../lib/router';
import { Button } from '../ui/button';
import { GoogleLinkRow } from './GoogleLinkRow';

import { account } from '../../lib/copy/account';
import { registerCopy } from '../../lib/copy';

/* This screen's words come with its chunk: the storefront carries none of them. */
registerCopy(account);

const CARD = 'rounded-lg border border-line bg-surface p-4 shadow-2';
const LABEL = 'text-[11.5px] font-extrabold text-muted';

/**
 * حسابي: the customer's own page.
 *
 * It holds the two things a buyer can change without asking anyone: the name
 * and address the account answers to, and whether a Google account is bound to
 * it. The rest of the account (orders, messages) keeps its own screens.
 */
export function AccountScreen() {
  const t = useCopy();
  const { status, isSignedIn, user } = useAuth();

  if (status === 'loading') {
    return (
      <main className="mx-auto w-full max-w-[720px] px-5 py-10 max-[560px]:px-3.5">
        <p className="text-[13px] text-muted">{t('account.loading')}</p>
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main className="mx-auto w-full max-w-[560px] px-5 py-16 max-[560px]:px-3.5">
        <div className="rounded-lg border border-line bg-surface p-7 text-center shadow-2">
          <h1 className="text-[20px] font-extrabold">{t('account.signInTitle')}</h1>
          <p className="mt-2 text-[14px] leading-[1.8] text-muted">{t('account.signInBody')}</p>
          <Button className="mt-5" onClick={() => navigate('/signin?next=/account')}>
            {t('account.signIn')}
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-10 max-[560px]:px-3.5">
      <h1 className="font-head text-[22px] font-extrabold text-body">{t('account.title')}</h1>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{t('account.intro')}</p>

      <section className={`mt-5 ${CARD}`}>
        <h2 className="font-head text-[15px] font-extrabold text-body">{t('account.details')}</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className={LABEL}>{t('account.name')}</dt>
            <dd className="mt-0.5 break-words text-[14px] font-bold text-body">{user.name}</dd>
          </div>
          <div className="min-w-0">
            <dt className={LABEL}>{t('account.email')}</dt>
            <dd className="mt-0.5 break-all text-[14px] font-bold text-body">{user.email}</dd>
          </div>
        </dl>
      </section>

      <section className={`mt-4 ${CARD}`}>
        <h2 className="font-head text-[15px] font-extrabold text-body">
          {t('account.googleTitle')}
        </h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">{t('account.googleHint')}</p>
        <div className="mt-3">
          <GoogleLinkRow />
        </div>
      </section>

      <Button variant="outline" className="mt-5" onClick={() => navigate('/')}>
        {t('account.backToStore')}
      </Button>
    </main>
  );
}
