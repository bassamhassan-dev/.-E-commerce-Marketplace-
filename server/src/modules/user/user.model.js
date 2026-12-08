import mongoose from 'mongoose';
import { ROLES, ROLE_VALUES } from '../../shared/constants/index.js';

/**
 * One account, one role. A seller's store profile is a separate document
 * created later (S2) and points back here; the role only says what the
 * account is allowed to do.
 */
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // An account created through Google starts without a password; one can be set
    // later from the reset link if the person wants to sign in both ways.
    passwordHash: {
      type: String,
      required: function passwordRequired() {
        return !this.googleId;
      },
      select: false,
    },
    // Google's subject (`sub`), never the email: the subject is what stays stable
    // when someone changes their address on Google's side.
    googleId: { type: String, unique: true, sparse: true },
    // The address Google showed when the identity was attached, kept only so the
    // account screen can say which identity is linked. It is never a sign-in key.
    googleEmail: { type: String, lowercase: true, trim: true },
    role: {
      type: String,
      enum: ROLE_VALUES,
      required: true,
      default: ROLES.CUSTOMER,
      index: true,
    },
    // The capabilities this one account holds on top of whatever its role
    // already grants. OPEN-15 asks for the permission list to live on the user,
    // so a single support agent can be handed the order desk without inventing a
    // role for them and without touching a route file.
    permissions: { type: [String], default: [] },
    // Active or suspended. A suspension is the admin's reversible stop: the
    // account keeps everything it owns, it just cannot be used.
    status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
    suspendedAt: { type: Date },
    suspensionReason: { type: String, maxlength: 300 },
    // A soft delete. The row stays because orders, the ledger and the audit log
    // point at it; everything that identifies the person is overwritten.
    deletedAt: { type: Date, index: true },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastLoginAt: { type: Date },
    emailVerifiedAt: { type: Date },
    // Single active email-confirmation token; only its SHA-256 hash is stored.
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date, select: false },
    // Single active password-reset token; only its SHA-256 hash is stored.
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
  },
  { timestamps: true, versionKey: false },
);

// Reuse the model when the module is evaluated again (test runners do that).
export const User = mongoose.models.User ?? mongoose.model('User', userSchema);
