import mongoose from 'mongoose';

/**
 * One document per refresh token, never per user: that is what makes
 * rotation, per-device logout and reuse detection possible.
 *
 * The token itself is never stored, only its SHA-256 hash.
 * `family` is the chain of rotations that started from one login.
 */
const sessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true },
    family: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ['active', 'rotated', 'revoked'],
      required: true,
      default: 'active',
      index: true,
    },
    expiresAt: { type: Date, required: true },
    rotatedAt: { type: Date },
    revokedAt: { type: Date },
    revokedReason: {
      type: String,
      enum: ['logout', 'password_change', 'password_reset', 'token_reuse'],
    },
    createdByIp: { type: String },
    userAgent: { type: String, maxlength: 300 },
  },
  { timestamps: true, versionKey: false },
);

// Expired sessions are deleted by MongoDB itself.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session = mongoose.models.Session ?? mongoose.model('Session', sessionSchema);
