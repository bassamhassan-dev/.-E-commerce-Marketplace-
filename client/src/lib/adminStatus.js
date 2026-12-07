/**
 * The state of a card or a shelf, said the same way on every screen.
 *
 * The server already hides what is dead from the storefront, so the admin screen
 * is the only place these four states are visible at all. One function, so the
 * list, the editor and the badge cannot disagree about what "off" means.
 */
import { toArabicDigits } from './format';

export const LIVE = 'live';
export const OFF = 'off';
export const SCHEDULED = 'scheduled';
export const ENDED = 'ended';

const LABELS = {
  [LIVE]: { label: 'شغّال', tone: 'gold' },
  [OFF]: { label: 'مقفول', tone: 'ink' },
  [SCHEDULED]: { label: 'مجدول', tone: 'link' },
  [ENDED]: { label: 'منتهي', tone: 'tint' },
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

function shortDate(value) {
  return toArabicDigits(
    new Date(value).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }),
  );
}

/** "دايماً", or the window the way a person reads it. */
export function windowLabel(row) {
  if (!row.startsAt && !row.endsAt) return 'دايماً';
  if (row.startsAt && row.endsAt) return `${shortDate(row.startsAt)} ← ${shortDate(row.endsAt)}`;
  if (row.startsAt) return `من ${shortDate(row.startsAt)}`;
  return `لحد ${shortDate(row.endsAt)}`;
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
