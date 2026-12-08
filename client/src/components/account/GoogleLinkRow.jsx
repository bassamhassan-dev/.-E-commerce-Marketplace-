import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, LogIn, Unlink } from 'lucide-react';

import { linkGoogle, unlinkGoogle } from '../../api/account';
import { SESSION_KEY, useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../lib/api';
import { useCopy } from '../../lib/copy';
import { GOOGLE_CLIENT_ID, promptGoogle } from '../../lib/google-identity';
import { Button } from '../ui/button';

/** The server's codes, said the way a person would say them. */
const MESSAGES = {
  GOOGLE_ACCOUNT_TAKEN: 'account.err.taken',
  GOOGLE_LINK_ONLY_SIGN_IN: 'account.err.onlySignIn',
  GOOGLE_TOKEN_INVALID: 'account.err.token',
  GOOGLE_EMAIL_NOT_VERIFIED: 'account.err.token',
};

/**
 * Whether a Google account is bound to this account, and the button that binds
 * or unbinds it.
 *
 * The binding always happens against the session that is signed in: the page
 * sends the token Google handed it and nothing else, and the server reads the
 * account from the session. A closed or skipped Google prompt resolves to
 * nothing and leaves the row, and the account, exactly as they were.
 */
export function GoogleLinkRow() {
  const t = useCopy();
  const { user } = useAuth();
  const { show } = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [linked, setLinked] = useState(Boolean(user?.googleLinked));
  const [email, setEmail] = useState(user?.googleEmail ?? null);
  const [busy, setBusy] = useState(null);

  /* The session in the cache is the user the rest of the app reads, so it takes
     the answer too: the header and this row never disagree about the link. */
  function adopt(next) {
    setLinked(Boolean(next.googleLinked));
    setEmail(next.googleEmail ?? null);
    queryClient.setQueryData(SESSION_KEY, (current) =>
      current ? { ...current, user: next } : current,
    );
  }

  function say(failure) {
    const key = failure instanceof ApiError && MESSAGES[failure.code];
    show(key ? t(key) : t('account.err.generic'));
  }

  async function link() {
    if (!GOOGLE_CLIENT_ID) {
      show(t('account.googleNotConfigured'));
      return;
    }

    setBusy('link');
    try {
      const credential = await promptGoogle(GOOGLE_CLIENT_ID);
      if (!credential) return;
      adopt(await linkGoogle(credential));
      show(t('account.googleLinkedToast'));
    } catch (failure) {
      say(failure);
    } finally {
      setBusy(null);
    }
  }

  async function unlink() {
    const ok = await confirm({
      title: t('account.unlinkTitle'),
      body: t('account.unlinkBody'),
      confirmLabel: t('account.unlinkConfirm'),
    });
    if (!ok) return;

    setBusy('unlink');
    try {
      adopt(await unlinkGoogle());
      show(t('account.googleUnlinkedToast'));
    } catch (failure) {
      say(failure);
    } finally {
      setBusy(null);
    }
  }

  const state = linked
    ? email
      ? t('account.googleLinked', { email })
      : t('account.googleLinkedNoEmail')
    : t('account.googleNotLinked');

  return (
    <div className="flex flex-col gap-3 rounded-md border border-line bg-surface2/70 p-3.5 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex min-w-0 items-center gap-1.5 font-head text-[13.5px] font-extrabold text-body">
        {linked ? (
          <Check className="h-4 w-4 shrink-0 text-gold" strokeWidth={2.4} aria-hidden="true" />
        ) : null}
        {/* A long Gmail address wraps inside the row instead of pushing the
            button off a phone screen. */}
        <span className="break-all">{state}</span>
      </p>

      {linked ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full shrink-0 sm:w-auto"
          onClick={unlink}
          disabled={busy !== null}
        >
          {busy === 'unlink' ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.2} aria-hidden="true" />
          ) : (
            <Unlink className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          )}
          {busy === 'unlink' ? t('account.googleUnlinking') : t('account.googleUnlink')}
        </Button>
      ) : (
        <Button
          type="button"
          size="sm"
          className="w-full shrink-0 sm:w-auto"
          onClick={link}
          disabled={busy !== null}
        >
          {busy === 'link' ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.2} aria-hidden="true" />
          ) : (
            <LogIn className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          )}
          {busy === 'link' ? t('account.googleLinking') : t('account.googleLink')}
        </Button>
      )}
    </div>
  );
}
