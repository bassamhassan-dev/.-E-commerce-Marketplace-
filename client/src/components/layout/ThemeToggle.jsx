import { Moon, Sun } from 'lucide-react';

import { useTheme } from '../../hooks/useTheme';
import { useCopy } from '../../lib/copy';
import { cn } from '../../lib/utils';

/**
 * The theme switch. It sits in the ink header next to the language chip and is
 * built the same way: a small square badge plus a label, so the two read as one
 * pair of settings. The badge shows the mode that is on (sun for light, moon for
 * dark) and the label names it, so it reads the same way in both themes without
 * ever depending on the page's own colours.
 */
export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const t = useCopy();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t(isDark ? 'theme.toLight' : 'theme.toDark')}
      aria-pressed={isDark}
      title={t(isDark ? 'theme.darkHint' : 'theme.lightHint')}
      className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-[13px] text-white transition-colors hover:bg-white/10 max-[1023px]:min-h-[44px] max-[1023px]:px-2.5"
    >
      <span
        className={cn(
          'grid h-[22px] w-[26px] place-items-center rounded-md transition-colors duration-200 ease-out-soft',
          isDark ? 'bg-gold text-ink' : 'bg-ink-soft text-gold',
        )}
      >
        {isDark ? (
          <Moon className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
        ) : (
          <Sun className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
        )}
      </span>
      <span className="font-bold max-[1180px]:hidden">
        {t(isDark ? 'theme.dark' : 'theme.light')}
      </span>
    </button>
  );
}
