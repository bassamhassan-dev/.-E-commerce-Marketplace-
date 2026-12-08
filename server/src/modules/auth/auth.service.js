import { randomUUID } from 'node:crypto';

import { AppError } from '../../shared/errors/app-error.js';
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from '../../shared/utils/password.js';
import { User } from '../user/user.model.js';
import { createGoogleVerifier } from './google.service.js';
import { Session } from './session.model.js';
import {
  generateRefreshSecret,
  hashToken,
  parseRefreshToken,
  refreshTokenFor,
  safeEqual,
  signAccessToken,
} from './auth.tokens.js';

const ACTIVE_STATUSES = ['active', 'rotated'];

/** A suspended or deleted account cannot start a session, by either door. */
function assertAccountUsable(user) {
  if (user.deletedAt) throw new AppError('ACCOUNT_DELETED');
  if (user.status === 'suspended') throw new AppError('ACCOUNT_SUSPENDED');
}
const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

function passwordResetMessage({ link, ttlMinutes }) {
  const text = [
    'وصلنا طلب لإعادة تعيين كلمة المرور على حسابك.',
    '',
    `افتح الرابط ده عشان تحدد كلمة مرور جديدة (صالح لمدة ${ttlMinutes} دقيقة):`,
    link,
    '',
    'لو مش إنت اللي طلبت ده، تجاهل الرسالة وكلمة المرور هتفضل زي ما هي.',
  ].join('\n');

  const html = `
    <div dir="rtl" style="font-family: system-ui, sans-serif; line-height: 1.7">
      <p>وصلنا طلب لإعادة تعيين كلمة المرور على حسابك.</p>
      <p>الرابط ده صالح لمدة ${ttlMinutes} دقيقة:</p>
      <p><a href="${link}">تعيين كلمة مرور جديدة</a></p>
      <p>لو مش إنت اللي طلبت ده، تجاهل الرسالة وكلمة المرور هتفضل زي ما هي.</p>
    </div>
  `.trim();

  return { text, html };
}

function emailVerificationMessage({ link }) {
  const text = [
    'أهلاً بيك.',
    '',
    'افتح الرابط ده عشان تأكد إن الإيميل ده بتاعك (صالح لمدة 24 ساعة):',
    link,
    '',
    'لو مش إنت اللي عملت الحساب، تجاهل الرسالة.',
  ].join('\n');

  const html = `
    <div dir="rtl" style="font-family: system-ui, sans-serif; line-height: 1.7">
      <p>أهلاً بيك.</p>
      <p>افتح الرابط ده عشان تأكد إن الإيميل ده بتاعك (صالح لمدة 24 ساعة):</p>
      <p><a href="${link}">تأكيد الإيميل</a></p>
      <p>لو مش إنت اللي عملت الحساب، تجاهل الرسالة.</p>
    </div>
  `.trim();

  return { text, html };
}

export function createAuthService({ config, logger, mailer, googleVerifier }) {
  const sessionTtlMs = config.auth.refreshTtlDays * 24 * 60 * 60 * 1000;

  // Google sign-in exists only when the server has a client id. The verifier can
  // be handed in (tests do that) so the token check is real code that runs, not a
  // branch that gets skipped.
  const verifyGoogleIdToken =
    googleVerifier ??
    (config.google.enabled ? createGoogleVerifier({ clientId: config.google.clientId }) : null);

  function accessTokenFor(user) {
    return {
      accessToken: signAccessToken({ userId: user._id, role: user.role }, config),
      expiresIn: config.auth.accessTtl,
    };
  }

  async function startSession({ user, ip, userAgent, family }) {
    const { secret, hash } = generateRefreshSecret();

    const session = await Session.create({
      user: user._id,
      tokenHash: hash,
      family: family ?? randomUUID(),
      expiresAt: new Date(Date.now() + sessionTtlMs),
      createdByIp: ip,
      userAgent: userAgent?.slice(0, 300),
    });

    return { session, refreshToken: refreshTokenFor(session._id, secret) };
  }

  async function revokeFamily(family, reason) {
    await Session.updateMany(
      { family, status: { $in: ACTIVE_STATUSES } },
      { $set: { status: 'revoked', revokedAt: new Date(), revokedReason: reason } },
    );
  }

  async function revokeSessions(userId, reason, exceptSessionId) {
    await Session.updateMany(
      {
        user: userId,
        status: { $in: ACTIVE_STATUSES },
        ...(exceptSessionId ? { _id: { $ne: exceptSessionId } } : {}),
      },
      { $set: { status: 'revoked', revokedAt: new Date(), revokedReason: reason } },
    );
  }

  async function register({ name, email, password, role, ip, userAgent }) {
    const passwordHash = await hashPassword(password, config.auth.bcryptRounds);

    let user;
    try {
      user = await User.create({ name, email, passwordHash, role });
    } catch (error) {
      if (error?.code === 11000) throw new AppError('EMAIL_ALREADY_REGISTERED');
      throw error;
    }

    const { refreshToken } = await startSession({ user, ip, userAgent });

    // A mail server hiccup must not fail a signup: the account exists and the
    // confirmation email can be resent from inside the app.
    await sendVerificationEmail(user).catch((error) => {
      logger.error(
        { err: error, userId: String(user._id) },
        'could not send the email confirmation message',
      );
    });

    return { user, refreshToken, ...accessTokenFor(user) };
  }

  async function login({ email, password, ip, userAgent }) {
    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user) {
      // Spend the same time as a real comparison, so the response time does
      // not tell an attacker which emails have accounts.
      await verifyPassword(password, DUMMY_PASSWORD_HASH);
      throw new AppError('INVALID_CREDENTIALS');
    }

    if (!user.passwordHash) {
      // A Google account has no password to compare against, and the answer has to
      // look and take the same time as any other wrong login.
      await verifyPassword(password, DUMMY_PASSWORD_HASH);
      throw new AppError('INVALID_CREDENTIALS');
    }

    const passwordMatches = await verifyPassword(password, user.passwordHash);
    if (!passwordMatches) throw new AppError('INVALID_CREDENTIALS');

    // The password was right, so the refusal can name the real reason.
    assertAccountUsable(user);

    user.lastLoginAt = new Date();
    await user.save();

    const { refreshToken } = await startSession({ user, ip, userAgent });

    return { user, refreshToken, ...accessTokenFor(user) };
  }

  async function refresh({ refreshToken, ip, userAgent }) {
    const parsed = parseRefreshToken(refreshToken);
    if (!parsed) throw new AppError('INVALID_REFRESH_TOKEN');

    const session = await Session.findById(parsed.id);
    if (!session) throw new AppError('INVALID_REFRESH_TOKEN');

    // The secret must match before anything else is decided, so a guessed
    // session id cannot be used to revoke someone else's chain.
    if (!safeEqual(hashToken(parsed.secret), session.tokenHash)) {
      throw new AppError('INVALID_REFRESH_TOKEN');
    }

    if (session.status === 'rotated') {
      await revokeFamily(session.family, 'token_reuse');
      throw new AppError(
        'REFRESH_TOKEN_REUSED',
        'This refresh token was already used. Every session from that login has been revoked.',
      );
    }

    if (session.status === 'revoked') throw new AppError('INVALID_REFRESH_TOKEN');
    if (session.expiresAt.getTime() <= Date.now()) throw new AppError('REFRESH_TOKEN_EXPIRED');

    // Claim the session atomically: two parallel refreshes cannot both win.
    const claimed = await Session.findOneAndUpdate(
      { _id: session._id, status: 'active' },
      { $set: { status: 'rotated', rotatedAt: new Date() } },
      { new: false },
    );

    if (!claimed) {
      await revokeFamily(session.family, 'token_reuse');
      throw new AppError('REFRESH_TOKEN_REUSED');
    }

    const user = await User.findById(session.user);
    if (!user) {
      await revokeFamily(session.family, 'token_reuse');
      throw new AppError('INVALID_REFRESH_TOKEN');
    }

    const { refreshToken: nextRefreshToken } = await startSession({
      user,
      ip,
      userAgent,
      family: session.family,
    });

    return { user, refreshToken: nextRefreshToken, ...accessTokenFor(user) };
  }

  async function logout({ refreshToken }) {
    const parsed = parseRefreshToken(refreshToken);

    if (parsed) {
      await Session.findOneAndUpdate(
        { _id: parsed.id, status: 'active' },
        { $set: { status: 'revoked', revokedAt: new Date(), revokedReason: 'logout' } },
      );
    }

    // Logging out is always a success, even with nothing to revoke.
    return { loggedOut: true };
  }

  /**
   * Signing in with Google: verify the ID token, then find or create the account
   * by the email Google has confirmed and keep the Google subject on it. An
   * existing password account with that email is linked, never duplicated, and
   * the same Google account signing in twice finds the same user.
   */
  async function googleSignIn({ idToken, ip, userAgent }) {
    // The switch is the client id in the environment, not the presence of a
    // verifier: handing in a verifier must never turn the endpoint on by itself.
    if (!config.google.enabled || !verifyGoogleIdToken) {
      throw new AppError(
        'GOOGLE_SIGN_IN_DISABLED',
        'Google sign-in is not configured on this server',
      );
    }

    const identity = await verifyGoogleIdToken(idToken);

    if (!identity.emailVerified) {
      throw new AppError(
        'GOOGLE_EMAIL_NOT_VERIFIED',
        'Google has not confirmed this email address',
      );
    }

    const user = await findOrCreateGoogleUser(identity);
    assertAccountUsable(user);

    user.lastLoginAt = new Date();
    await user.save();

    const { refreshToken } = await startSession({ user, ip, userAgent });

    return { user, refreshToken, ...accessTokenFor(user) };
  }

  /**
   * Attach a Google identity to the account that is already signed in.
   *
   * The account is the session's own, never one named in the request body, and
   * an identity already bound elsewhere is refused instead of moved.
   */
  async function linkGoogle({ user, idToken }) {
    if (!config.google.enabled || !verifyGoogleIdToken) {
      throw new AppError(
        'GOOGLE_SIGN_IN_DISABLED',
        'Google sign-in is not configured on this server',
      );
    }

    const identity = await verifyGoogleIdToken(idToken);

    if (!identity.emailVerified) {
      throw new AppError(
        'GOOGLE_EMAIL_NOT_VERIFIED',
        'Google has not confirmed this email address',
      );
    }

    const taken = await User.findOne({ googleId: identity.subject, _id: { $ne: user._id } });

    if (taken) {
      throw new AppError(
        'GOOGLE_ACCOUNT_TAKEN',
        'That Google account is already linked to a different account',
      );
    }

    const account = await User.findById(user._id);

    if (!account) throw new AppError('UNAUTHENTICATED');

    account.googleId = identity.subject;
    account.googleEmail = identity.email;
    account.emailVerifiedAt ??= new Date();
    await account.save();

    return { user: account };
  }

  /** Take the Google identity off the signed-in account, never off anyone else's. */
  async function unlinkGoogle({ user }) {
    const account = await User.findById(user._id).select('+passwordHash');

    if (!account) throw new AppError('UNAUTHENTICATED');
    if (!account.googleId) return { user: account };

    // Removing the only way in would lock the account out of itself.
    if (!account.passwordHash) {
      throw new AppError(
        'GOOGLE_LINK_ONLY_SIGN_IN',
        'Set a password on this account before removing Google',
      );
    }

    account.googleId = undefined;
    account.googleEmail = undefined;
    await account.save();

    return { user: account };
  }

  async function findOrCreateGoogleUser(identity) {
    const linked = await User.findOne({ googleId: identity.subject });
    if (linked) return linked;

    const byEmail = await User.findOne({ email: identity.email });

    if (byEmail) {
      if (byEmail.googleId && byEmail.googleId !== identity.subject) {
        throw new AppError(
          'GOOGLE_ACCOUNT_TAKEN',
          'This email is already linked to a different Google account',
        );
      }

      // The same person: Google just confirmed the address the account already
      // uses, so the account is linked rather than copied.
      byEmail.googleId = identity.subject;
      byEmail.googleEmail = identity.email;
      byEmail.emailVerifiedAt ??= new Date();

      return byEmail;
    }

    try {
      return await User.create({
        name: identity.name ?? identity.email.split('@')[0],
        email: identity.email,
        googleId: identity.subject,
        googleEmail: identity.email,
        // Google confirmed the address, so the account starts confirmed.
        emailVerifiedAt: new Date(),
      });
    } catch (error) {
      // Two first sign-ins at the same moment: the unique index picked a winner,
      // and that account is the one to use.
      if (error?.code === 11000) {
        const user = await User.findOne({
          $or: [{ googleId: identity.subject }, { email: identity.email }],
        });
        if (user) return user;
      }

      throw error;
    }
  }

  async function sendVerificationEmail(user) {
    const { secret, hash } = generateRefreshSecret();

    user.emailVerificationTokenHash = hash;
    user.emailVerificationExpiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
    await user.save();

    const link = `${config.clientUrl}/verify-email?token=${encodeURIComponent(secret)}`;
    const { text, html } = emailVerificationMessage({ link });

    // The token is saved above; the message goes out on its own, so a slow or
    // dead mail server cannot hold the sign-up or the resend open.
    mailer.sendLater({ to: user.email, subject: 'تأكيد الإيميل', text, html });
  }

  async function verifyEmail({ token }) {
    const user = await User.findOne({
      emailVerificationTokenHash: hashToken(token),
      emailVerificationExpiresAt: { $gt: new Date() },
    }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');

    if (!user) throw new AppError('EMAIL_VERIFICATION_INVALID');

    user.emailVerifiedAt = new Date();
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();

    return { verified: true, email: user.email };
  }

  async function resendVerificationEmail({ user }) {
    const account = await User.findById(user._id);

    if (!account) throw new AppError('UNAUTHENTICATED');
    if (account.emailVerifiedAt) throw new AppError('EMAIL_ALREADY_VERIFIED');

    await sendVerificationEmail(account);

    return { sent: true };
  }

  async function requestPasswordReset({ email }) {
    const user = await User.findOne({ email });

    if (user) {
      const { secret, hash } = generateRefreshSecret();
      const ttlMinutes = config.auth.passwordResetTtlMinutes;

      user.passwordResetTokenHash = hash;
      user.passwordResetExpiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
      await user.save();

      const link = `${config.clientUrl}/reset-password?token=${encodeURIComponent(secret)}`;
      const { text, html } = passwordResetMessage({ link, ttlMinutes });

      // The token is saved above and the answer is the same whether the address
      // exists or not; the message leaves on its own, so the person does not sit
      // there while an unreachable mail server is given ten seconds to fail.
      mailer.sendLater({
        to: user.email,
        subject: 'إعادة تعيين كلمة المرور',
        text,
        html,
      });
    }

    // Same answer either way: the endpoint must not reveal which emails exist.
    return { sent: true };
  }

  async function resetPassword({ token, password }) {
    const user = await User.findOne({
      passwordResetTokenHash: hashToken(token),
      passwordResetExpiresAt: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetExpiresAt');

    if (!user) {
      throw new AppError('INVALID_TOKEN', 'This password reset link is invalid or has expired');
    }

    user.passwordHash = await hashPassword(password, config.auth.bcryptRounds);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();

    await revokeSessions(user._id, 'password_reset');

    return { reset: true };
  }

  async function changePassword({ user, currentPassword, newPassword, currentRefreshToken }) {
    const account = await User.findById(user._id).select('+passwordHash');

    if (!account.passwordHash) {
      throw new AppError('PASSWORD_NOT_SET');
    }

    const matches = await verifyPassword(currentPassword, account.passwordHash);
    if (!matches) {
      throw new AppError('INVALID_CREDENTIALS', 'The current password is incorrect');
    }

    account.passwordHash = await hashPassword(newPassword, config.auth.bcryptRounds);
    await account.save();

    // Every other device is logged out; the device that changed the password stays.
    const currentSessionId = parseRefreshToken(currentRefreshToken)?.id;
    await revokeSessions(account._id, 'password_change', currentSessionId);

    return { changed: true };
  }

  return {
    register,
    login,
    googleSignIn,
    linkGoogle,
    unlinkGoogle,
    refresh,
    logout,
    verifyEmail,
    resendVerificationEmail,
    requestPasswordReset,
    resetPassword,
    changePassword,
  };
}
