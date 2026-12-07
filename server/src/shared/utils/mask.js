/**
 * Keeps the last few characters of a secret and hides the rest, so a screen can
 * show "which account is this?" without ever holding the whole number.
 */
export function maskSecret(value, { visible = 4 } = {}) {
  if (value == null || value === '') return null;

  const text = String(value);
  if (text.length <= visible) return '•'.repeat(text.length);

  return `${'•'.repeat(4)}${text.slice(-visible)}`;
}
