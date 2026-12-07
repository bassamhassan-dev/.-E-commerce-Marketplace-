import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { requireAuth } from './auth.middleware.js';
import { createAuthController } from './auth.controller.js';
import {
  changePasswordSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  googleSignInSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.validation.js';

export function createAuthRouter({ service, rateLimiters }) {
  const router = Router();
  const controller = createAuthController(service);

  router.post('/register', rateLimiters.auth, validate(registerSchema), controller.register);
  router.post('/login', rateLimiters.auth, validate(loginSchema), controller.login);
  router.post('/google', rateLimiters.auth, validate(googleSignInSchema), controller.google);
  router.post('/refresh', rateLimiters.refresh, controller.refresh);
  router.post('/logout', controller.logout);
  router.post(
    '/verify-email',
    rateLimiters.auth,
    validate(verifyEmailSchema),
    controller.verifyEmail,
  );
  router.post(
    '/verify-email/resend',
    requireAuth,
    rateLimiters.auth,
    controller.resendVerification,
  );
  router.post(
    '/forgot-password',
    rateLimiters.auth,
    validate(forgotPasswordSchema),
    controller.forgotPassword,
  );
  router.post(
    '/reset-password',
    rateLimiters.auth,
    validate(resetPasswordSchema),
    controller.resetPassword,
  );

  router.get('/me', requireAuth, controller.me);
  router.patch(
    '/password',
    requireAuth,
    rateLimiters.auth,
    validate(changePasswordSchema),
    controller.changePassword,
  );

  return router;
}
