import { randomUUID } from 'node:crypto';

import { AppError } from '../../shared/errors/app-error.js';
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from '../../shared/utils/password.js';
import { User } from '../user/user.model.js';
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

export function createAuthService({ config, logger, mailer }) {
  const sessionTtlMs = config.auth.refreshTtlDays * 24 * 60 * 60 * 1000;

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

    const passwordMatches = await verifyPassword(password, user.passwordHash);
    if (!passwordMatches) throw new AppError('INVALID_CREDENTIALS');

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

  async function sendVerificationEmail(user) {
    const { secret, hash } = generateRefreshSecret();

    user.emailVerificationTokenHash = hash;
    user.emailVerificationExpiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
    await user.save();

    const link = `${config.clientUrl}/verify-email?token=${encodeURIComponent(secret)}`;
    const { text, html } = emailVerificationMessage({ link });

    await mailer.send({ to: user.email, subject: 'تأكيد الإيميل', text, html });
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

      try {
        await mailer.send({
          to: user.email,
          subject: 'إعادة تعيين كلمة المرور',
          text,
          html,
        });
      } catch (error) {
        logger.error({ err: error, userId: String(user._id) }, 'could not send the reset email');
      }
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
    refresh,
    logout,
    verifyEmail,
    resendVerificationEmail,
    requestPasswordReset,
    resetPassword,
    changePassword,
  };
}
