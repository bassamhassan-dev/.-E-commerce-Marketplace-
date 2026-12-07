import mongoose from 'mongoose';

/**
 * Append-only record of privileged access: which admin, what they touched, and when.
 * Nothing in the application updates or deletes these documents, and the model
 * refuses to let a query do it either.
 */
const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String, required: true, index: true },
    method: { type: String },
    path: { type: String },
    requestId: { type: String },
    ip: { type: String },
    metadata: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

function refuseChange() {
  throw new Error('auditLogs are append-only: they cannot be updated or deleted');
}

for (const operation of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
  'replaceOne',
]) {
  auditLogSchema.pre(operation, refuseChange);
}

export const AuditLog = mongoose.models.AuditLog ?? mongoose.model('AuditLog', auditLogSchema);
