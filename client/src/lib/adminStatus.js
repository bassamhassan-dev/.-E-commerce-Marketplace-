/**
 * The state of a card or a shelf, said the same way on every screen.
 *
 * The server already hides what is dead from the storefront, so the admin screen
 * is the only place these four states are visible at all. One function, so the
 * list, the editor and the badge cannot disagree about what "off" means.
 */
import { copyFor } from './copy';
import { toArabicDigits } from './format';

export const LIVE = 'live';
export const OFF = 'off';
export const SCHEDULED = 'scheduled';
export const ENDED = 'ended';

const LABELS = {
  [LIVE]: { label: 'bo.ad.st.live', tone: 'gold' },
  [OFF]: { label: 'bo.ad.st.off', tone: 'ink' },
  [SCHEDULED]: { label: 'bo.ad.st.scheduled', tone: 'link' },
  [ENDED]: { label: 'bo.ad.st.ended', tone: 'tint' },
};

export function stateOf(row, now = Date.now()) {
  const starts = row.startsAt ? Date.parse(row.startsAt) : null;
  const ends = row.endsAt ? Date.parse(row.endsAt) : null;

  if (!row.isActive) return OFF;
  if (starts && starts > now) return SCHEDULED;
  if (ends && ends <= now) return ENDED;
  return LIVE;
}

export function stateBadge(row, now = Date.now()) {
  return LABELS[stateOf(row, now)];
}

function shortDate(value, lang) {
  const text = new Date(value).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return lang === 'en' ? text : toArabicDigits(text);
}

/** Always, or the window the way a person reads it. */
export function windowLabel(row, t, lang = 'ar') {
  const tr = t ?? ((key, values) => copyFor('ar', key, values));
  if (!row.startsAt && !row.endsAt) return tr('bo.ad.st.always');
  if (row.startsAt && row.endsAt) {
    return `${shortDate(row.startsAt, lang)} ← ${shortDate(row.endsAt, lang)}`;
  }
  if (row.startsAt) return tr('bo.ad.st.from', { date: shortDate(row.startsAt, lang) });

  return tr('bo.ad.st.until', { date: shortDate(row.endsAt, lang) });
}

/** An ISO string for <input type="datetime-local">, in the browser's zone. */
export function toLocalInput(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (value) => String(value).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The other way, and empty means "no edge" rather than the epoch. */
export function fromLocalInput(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
