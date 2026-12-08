import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import {
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
} from '../../shared/utils/cookies.js';
import { serializeUser } from '../user/user.serializer.js';

export function createAuthController(service) {
  return {
    register: asyncHandler(async (req, res) => {
      const result = await service.register({
        ...req.body,
        ip: req.ip,
        userAgent: req.get('user-agent'),
      });

      setRefreshCookie(res, result.refreshToken, req.app.locals.config);

      return sendSuccess(
        res,
        {
          user: serializeUser(result.user),
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
        },
        { status: 201 },
      );
    }),

    login: asyncHandler(async (req, res) => {
      const result = await service.login({
        ...req.body,
        ip: req.ip,
        userAgent: req.get('user-agent'),
      });

      setRefreshCookie(res, result.refreshToken, req.app.locals.config);

      return sendSuccess(res, {
        user: serializeUser(result.user),
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
      });
    }),

    google: asyncHandler(async (req, res) => {
      const result = await service.googleSignIn({
        ...req.body,
        ip: req.ip,
        userAgent: req.get('user-agent'),
      });

      setRefreshCookie(res, result.refreshToken, req.app.locals.config);

      return sendSuccess(res, {
        user: serializeUser(result.user),
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
      });
    }),

    linkGoogle: asyncHandler(async (req, res) => {
      // The account is always the one the request is authenticated as.
      const result = await service.linkGoogle({ user: req.user, idToken: req.body.idToken });

      return sendSuccess(res, { user: serializeUser(result.user) });
    }),

    unlinkGoogle: asyncHandler(async (req, res) => {
      const result = await service.unlinkGoogle({ user: req.user });

      return sendSuccess(res, { user: serializeUser(result.user) });
    }),

    refresh: asyncHandler(async (req, res) => {
      const result = await service.refresh({
        refreshToken: readRefreshCookie(req, req.app.locals.config),
        ip: req.ip,
        userAgent: req.get('user-agent'),
      });

      setRefreshCookie(res, result.refreshToken, req.app.locals.config);

      return sendSuccess(res, {
        user: serializeUser(result.user),
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
      });
    }),

    logout: asyncHandler(async (req, res) => {
      const result = await service.logout({
        refreshToken: readRefreshCookie(req, req.app.locals.config),
      });

      clearRefreshCookie(res, req.app.locals.config);

      return sendSuccess(res, result);
    }),

    verifyEmail: asyncHandler(async (req, res) => {
      const result = await service.verifyEmail({ token: req.body.token });

      return sendSuccess(res, result);
    }),

    resendVerification: asyncHandler(async (req, res) => {
      const result = await service.resendVerificationEmail({ user: req.user });

      return sendSuccess(res, result);
    }),

    forgotPassword: asyncHandler(async (req, res) => {
      const result = await service.requestPasswordReset({ email: req.body.email });

      return sendSuccess(res, result);
    }),

    resetPassword: asyncHandler(async (req, res) => {
      const result = await service.resetPassword({
        token: req.body.token,
        password: req.body.password,
      });

      clearRefreshCookie(res, req.app.locals.config);

      return sendSuccess(res, result);
    }),

    changePassword: asyncHandler(async (req, res) => {
      const result = await service.changePassword({
        user: req.user,
        currentPassword: req.body.currentPassword,
        newPassword: req.body.newPassword,
        currentRefreshToken: readRefreshCookie(req, req.app.locals.config),
      });

      return sendSuccess(res, result);
    }),

    me: asyncHandler(async (req, res) => sendSuccess(res, { user: serializeUser(req.user) })),
  };
}
