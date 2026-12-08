import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, EyeOff, Loader2 } from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { ApiError, request } from '../../lib/api';
import { copyFor, useCopy } from '../../lib/copy';
import { navigate } from '../../lib/router';
import { readLanguage } from '../../stores/language';
import { cn } from '../../lib/utils';
import { BrandMark } from '../BrandMark';
import { BRAND } from '../../brand';
import { useReducedMotion } from '../../hooks/useReducedMotion';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

/** The server's codes, said the way a person would say them. */
const MESSAGES = {
  INVALID_CREDENTIALS: 'signin.err.invalidCredentials',
  EMAIL_ALREADY_REGISTERED: 'signin.err.emailRegistered',
  EMAIL_NOT_VERIFIED: 'signin.err.emailNotVerified',
  GOOGLE_TOKEN_INVALID: 'signin.err.googleToken',
  GOOGLE_EMAIL_NOT_VERIFIED: 'signin.err.googleEmailNotVerified',
  GOOGLE_ACCOUNT_TAKEN: 'signin.err.googleTaken',
  NETWORK: 'signin.err.network',
  TIMEOUT: 'signin.err.timeout',
};

/* Outside a component there is no hook to read, so these helpers ask the
   language store directly. */
const say = (key) => copyFor(readLanguage(), key);

function messageFor(error) {
  if (error instanceof ApiError) {
    if (MESSAGES[error.code]) return say(MESSAGES[error.code]);
    if (error.status === 503 || error.code === 'GOOGLE_SIGN_IN_DISABLED') {
      return say('signin.err.googleOff');
    }
    if (error.status === 429) return say('signin.err.tooMany');
    if (error.status === 422 && error.details && error.details.length)
      return error.details[0].message;
    return error.message;
  }
  return say('signin.err.generic');
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(mode, form) {
  if (mode === 'register' && form.name.trim().length < 2) return say('signin.err.nameShort');
  if (!EMAIL.test(form.email.trim())) return say('signin.err.emailInvalid');
  if (mode === 'forgot') return null;
  if (form.password.length < 8) return say('signin.err.passwordShort');
  if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password))
    return say('signin.err.passwordWeak');
  // The confirm field is a typing check, not a second rule: it can only ever
  // agree with the password the server receives, so it runs last and leaves the
  // strength rules above untouched.
  if (mode === 'register' && (form.confirm ?? '') !== form.password)
    return say('signin.err.confirmMismatch');
  return null;
}

/**
 * The mark, then the word, then the latin name: once, in about a second.
 *
 * It leads the card because this is the one screen a signed-out visitor sees.
 * Vector, not a video: the mark settles, the three Arabic letters rise in turn,
 * DOKKAN follows. Anyone whose system asks for less motion gets the finished
 * lockup with no animation at all.
 */
function BrandIntro({ reduced }) {
  const letters = [...BRAND.name];

  return (
    <div className="flex flex-col items-center gap-1.5">
      <BrandMark className={cn('h-9 w-9', !reduced && 'brand-in-mark')} title={BRAND.name} />
      <span className="flex items-end font-head text-[26px] font-extrabold leading-none text-body">
        {letters.map((letter, index) => (
          <span
            key={`${letter}-${index}`}
            className={cn(!reduced && 'brand-in-letter')}
            style={reduced ? undefined : { animationDelay: `${200 + index * 90}ms` }}
          >
            {letter}
          </span>
        ))}
      </span>
      <span
        className={cn(
          'font-latin text-[9px] font-semibold uppercase tracking-[0.38em] text-gold [text-indent:0.38em]',
          !reduced && 'brand-in-letter',
        )}
        style={reduced ? undefined : { animationDelay: '560ms' }}
      >
        {BRAND.latin}
      </span>
    </div>
  );
}

function Field({
  id,
  label,
  type = 'text',
  value,
  onChange,
  autoComplete,
  hint,
  invalid,
  trailing,
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={invalid || undefined}
          className={cn(
            'h-[46px] w-full rounded-sm border bg-surface2 px-3.5 text-[14.5px] text-body outline-none transition-colors duration-200 placeholder:text-placeholder',
            'focus:border-gold focus:ring-2 focus:ring-gold/25',
            invalid ? 'border-danger' : 'border-line hover:border-line-strong',
            trailing && 'pe-11',
          )}
        />
        {trailing}
      </div>
      {hint ? <p className="mt-1.5 text-[11.5px] text-muted">{hint}</p> : null}
    </div>
  );
}

/**
 * Sign in, create an account, or ask for a reset link.
 *
 * The session lives in AuthContext; this screen collects the three things the
 * API asks for and says what it answers back in plain Arabic instead of handing
 * someone a code.
 */
export function SignInPage({ next = '/' }) {
  const t = useCopy();
  const { status, user, signIn, registerUser, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState('signin');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const reduced = useReducedMotion();
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [googleNote, setGoogleNote] = useState(null);
  const firstField = useRef(null);

  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';

  // Someone who runs a dashboard should land on it, not on the shop. The
  // requested page still wins when it is a real one; only the bare "/" is
  // replaced by the dashboard their role works in.
  const roleHome = user?.role === 'admin' ? '/admin' : user?.role === 'seller' ? '/seller' : '/';
  const landing = target === '/' ? roleHome : target;

  useEffect(() => {
    if (status === 'signed-in') navigate(landing, { replace: true });
  }, [status, landing]);

  useEffect(() => {
    if (firstField.current) firstField.current.focus({ preventScroll: true });
  }, [mode]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  function switchMode(nextMode) {
    setMode(nextMode);
    setError(null);
    setNotice(null);
    setGoogleNote(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;

    const problem = validate(mode, form);
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === 'forgot') {
        await request('/api/v1/auth/forgot-password', {
          method: 'POST',
          auth: false,
          body: { email: form.email.trim().toLowerCase() },
        });
        setNotice(t('signin.resetSent'));
        return;
      }

      if (mode === 'register') {
        await registerUser(form.name.trim(), form.email.trim().toLowerCase(), form.password);
      } else {
        await signIn(form.email.trim().toLowerCase(), form.password);
      }
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setGoogleNote(null);

    if (!GOOGLE_CLIENT_ID) {
      setGoogleNote(t('signin.googleNote'));
      return;
    }

    try {
      const credential = await promptGoogle(GOOGLE_CLIENT_ID);
      if (!credential) return;
      setBusy(true);
      await signInWithGoogle(credential);
    } catch (failure) {
      const message = messageFor(failure);
      if (
        failure instanceof ApiError &&
        (failure.status === 503 || failure.code === 'GOOGLE_SIGN_IN_DISABLED')
      ) {
        setGoogleNote(message);
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  const heading =
    mode === 'register'
      ? t('signin.title.register')
      : mode === 'forgot'
        ? t('signin.title.forgot')
        : t('signin.title.signin');
  const submitLabel =
    mode === 'register'
      ? t('signin.action.register')
      : mode === 'forgot'
        ? t('signin.action.forgot')
        : t('signin.action.signin');

  return (
    <main className="mx-auto w-full max-w-[1080px] px-5 py-8 max-[560px]:px-3.5 max-[560px]:py-5">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="mb-4 inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface px-2.5 py-1 text-[12.5px] font-bold text-body transition-all duration-200 hover:-translate-y-px hover:border-line-strong max-[900px]:min-h-[44px] max-[900px]:px-3.5"
      >
        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
        {t('signin.back')}
      </button>

      <div className="grid overflow-hidden rounded-lg border border-line bg-surface shadow-2 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
        <aside className="hidden flex-col gap-8 bg-ink p-7 text-white md:flex">
          <div className="my-auto">
            <p className="font-head text-[22px] font-extrabold leading-[1.5]">
              {mode === 'register' ? t('signin.heroRegisterPre') : t('signin.heroPre')}{' '}
              <span className="text-gold">
                {mode === 'register' ? t('signin.heroRegisterEm') : t('signin.heroEm')}
              </span>
              {mode === 'register' ? t('signin.heroRegisterTail') : null}
            </p>
            <ul className="mt-5 flex flex-col gap-3">
              {[t('signin.bullet1'), t('signin.bullet2'), t('signin.bullet3')].map((line) => (
                <li
                  key={line}
                  className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-[#D8DED6]"
                >
                  <span className="mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-gold text-ink">
                    <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                  {line}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[11.5px] leading-relaxed text-[#9FB0A8]">{t('signin.footNote')}</p>
        </aside>

        <section className="p-6 max-[560px]:p-4">
          <BrandIntro reduced={reduced} />
          <h1 className="mt-4 text-center text-[22px] font-extrabold max-[560px]:text-[19px]">
            {heading}
          </h1>
          <p className="mt-1.5 text-center text-[13px] text-muted">
            {mode === 'register'
              ? t('signin.sub.register')
              : mode === 'forgot'
                ? t('signin.sub.forgot')
                : target !== '/'
                  ? t('signin.sub.signin')
                  : t('signin.welcome')}
          </p>

          <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
            {mode === 'register' ? (
              <Field
                id="name"
                label={t('signin.fieldName')}
                value={form.name}
                onChange={set('name')}
                autoComplete="name"
                invalid={Boolean(error) && form.name.trim().length < 2}
              />
            ) : null}

            <Field
              id="email"
              label={t('signin.fieldEmail')}
              type="email"
              value={form.email}
              onChange={set('email')}
              autoComplete="email"
              invalid={Boolean(error) && !EMAIL.test(form.email.trim())}
            />

            {mode !== 'forgot' ? (
              <Field
                id="password"
                label={t('signin.fieldPassword')}
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={set('password')}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                hint={mode === 'register' ? t('signin.passwordHint') : undefined}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? t('signin.hidePassword') : t('signin.showPassword')}
                    className="absolute end-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors hover:text-body"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </button>
                }
              />
            ) : null}

            {mode === 'register' ? (
              <Field
                id="confirm"
                label={t('signin.fieldConfirm')}
                type={showPassword ? 'text' : 'password'}
                value={form.confirm}
                onChange={set('confirm')}
                autoComplete="new-password"
                invalid={Boolean(error) && (form.confirm ?? '') !== form.password}
              />
            ) : null}

            {error ? (
              <p
                role="alert"
                className="rounded-sm bg-danger-tint px-3 py-2 text-[12.5px] font-bold leading-relaxed text-danger"
              >
                {error}
              </p>
            ) : null}

            {notice ? (
              <p
                role="status"
                className="rounded-sm bg-link-tint px-3 py-2 text-[12.5px] font-bold leading-relaxed text-link-deep"
              >
                {notice}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="mt-1 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-pill bg-gold px-6 font-head text-[15px] font-extrabold text-ink transition-all duration-200 hover:bg-gold-strong hover:shadow-gold active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {submitLabel}
            </button>
          </form>

          {mode !== 'forgot' ? (
            <>
              <div className="my-4 flex items-center gap-3 text-[11.5px] text-muted">
                <span className="h-px flex-1 bg-line" aria-hidden="true" />
                {t('signin.or')}
                <span className="h-px flex-1 bg-line" aria-hidden="true" />
              </div>

              <button
                type="button"
                onClick={handleGoogle}
                disabled={busy}
                className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-pill border border-line-strong bg-surface text-[14px] font-bold text-body transition-all duration-200 hover:-translate-y-px hover:bg-surface2 disabled:opacity-60"
              >
                <GoogleMark />
                {t('signin.google')}
              </button>

              {googleNote ? (
                <p
                  className="mt-2 rounded-sm bg-surface2 px-3 py-2 text-[12px] leading-relaxed text-muted"
                  role="status"
                >
                  {googleNote}
                </p>
              ) : null}
            </>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px]">
            {mode === 'signin' ? (
              <>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-bold text-link-text hover:underline"
                >
                  {t('signin.noAccount')}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-muted hover:text-body hover:underline"
                >
                  {t('signin.title.forgot')}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-bold text-link-text hover:underline"
              >
                {t('signin.backToSignIn')}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

/** The Google mark, drawn rather than fetched. */
function GoogleMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.5 17.7 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.1 24.5c0-1.6-.1-2.8-.4-4.1H24v8.4h12.5c-.3 2.1-1.6 5.2-4.6 7.3l7.6 5.9c4.5-4.2 6.6-10.3 6.6-17.5z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.6a14.6 14.6 0 0 1 0-9.2l-7.9-6.2a24 24 0 0 0 0 21.6l7.9-6.2z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.5-5.9l-7.6-5.9c-2.1 1.4-4.8 2.4-7.9 2.4-6.3 0-11.6-4-13.5-9.6l-7.9 6.2C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}

/**
 * Google Identity Services, loaded on demand. Only reached when a client id is
 * configured; without one the button explains itself instead of failing.
 */
function promptGoogle(clientId) {
  return new Promise((resolve, reject) => {
    const start = () => {
      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => resolve(response.credential || null),
        });
        window.google.accounts.id.prompt((notification) => {
          if (notification.isNotDisplayed && notification.isNotDisplayed()) resolve(null);
          if (notification.isSkippedMoment && notification.isSkippedMoment()) resolve(null);
        });
      } catch (error) {
        reject(error);
      }
    };

    if (window.google && window.google.accounts) {
      start();
      return;
    }

    const existing = document.querySelector('script[data-google-identity]');
    if (existing) {
      existing.addEventListener('load', start, { once: true });
      existing.addEventListener('error', () => reject(new Error('google script failed')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleIdentity = 'true';
    script.addEventListener('load', start, { once: true });
    script.addEventListener('error', () => reject(new Error('google script failed')), {
      once: true,
    });
    document.head.appendChild(script);
  });
}
