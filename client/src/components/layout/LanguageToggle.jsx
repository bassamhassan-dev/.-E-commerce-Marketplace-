import { useCopy } from '../../lib/copy';
import { cn } from '../../lib/utils';
import { useLanguage } from '../../stores/language';

/**
 * The language switch for the back office.
 *
 * The storefront has had one in its header since the copy layer landed; the
 * seller and admin panels never did, which is why they read Arabic-only. This is
 * the same control with the same badge-and-label shape as the theme switch
 * beside it, so the two read as one pair of settings.
 */
export function LanguageToggle() {
  const { lang, toggle } = useLanguage();
  const t = useCopy();
  const isEnglish = lang === 'en';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t('lang.switch')}
      title={t('lang.switch')}
      className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-[13px] text-white transition-colors hover:bg-white/10 max-[1023px]:min-h-[44px] max-[1023px]:px-2.5"
    >
      <span
        className={cn(
          'grid h-[22px] w-[26px] place-items-center rounded-md font-latin text-[11px] font-semibold tracking-[0.4px] transition-colors duration-200 ease-out-soft',
          isEnglish ? 'bg-gold text-ink' : 'bg-ink-soft text-gold',
        )}
      >
        {isEnglish ? 'EN' : 'ع'}
      </span>
      <span className="font-bold max-[1180px]:hidden">{isEnglish ? 'English' : 'العربية'}</span>
    </button>
  );
}
