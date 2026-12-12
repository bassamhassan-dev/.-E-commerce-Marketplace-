import { useCopy } from '../../lib/copy';
import { BrandLockup } from '../BrandMark';
import { Button } from '../ui/button';

/**
 * The shop saying it is not open yet.
 *
 * Drawn instead of the storefront when the API is booting or unreachable, so a
 * visitor never reads a half-loaded shop as one that sells nothing. It retries
 * by itself; the button is for someone who would rather not wait.
 */
export function StoreStarting({ onRetry }) {
  const t = useCopy();

  return (
    <main className="grid min-h-screen place-items-center bg-page px-5 py-16">
      <div className="w-full max-w-[460px] rounded-lg border border-line bg-surface p-7 text-center shadow-2">
        <BrandLockup size="lg" tone="dark" />
        <h1 className="mt-5 text-[20px] font-extrabold text-body">{t('app.startingTitle')}</h1>
        <p className="mt-2 text-[14px] leading-[1.8] text-muted">{t('app.startingBody')}</p>
        <Button type="button" className="mt-5" onClick={onRetry}>
          {t('app.startingRetry')}
        </Button>
        <p className="mt-4 text-[12.5px] text-muted">{t('app.startingAuto')}</p>
      </div>
    </main>
  );
}
