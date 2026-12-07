import { z } from 'zod';
import { SELF_REGISTERABLE_ROLES } from '../../shared/constants/index.js';

const email = z.string().trim().toLowerCase().email('Must be a valid email address').max(254);

const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

const existingPassword = z.string().min(1, 'Password is required').max(72);

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email,
    password: newPassword,
    // Admin is never self-registered; it is created by `npm run create-admin`.
    role: z.enum(SELF_REGISTERABLE_ROLES).default('customer'),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email,
    password: existingPassword,
  }),
});

export const googleSignInSchema = z.object({
  body: z.object({
    // The ID token the Google button hands the browser. It is verified on the
    // server; nothing else about the account comes from the client.
    idToken: z.string().trim().min(20, 'Send the Google ID token').max(4096),
  }),
});

export const verifyEmailSchema = z.object({
  body: z.object({ token: z.string().min(20, 'Confirmation token is invalid').max(200) }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({ email }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(20, 'Reset token is invalid').max(200),
    password: newPassword,
  }),
});

export const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: existingPassword,
      newPassword,
    })
    .refine((data) => data.currentPassword !== data.newPassword, {
      message: 'The new password must be different from the current one',
      path: ['newPassword'],
    }),
});
