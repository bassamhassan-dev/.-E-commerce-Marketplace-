import { AuditLog } from './audit-log.model.js';

/**
 * Writes one audit entry. There is deliberately no update or delete here:
 * a correction is another entry, not an edit of the old one.
 */
export function recordAuditEntry({
  actor,
  action,
  resourceType,
  resourceId,
  method,
  path,
  requestId,
  ip,
  metadata,
}) {
  return AuditLog.create({
    actor: actor?.id ?? actor?._id,
    actorRole: actor?.role,
    action,
    resourceType,
    resourceId: String(resourceId),
    method,
    path,
    requestId,
    ip,
    metadata,
  });
}
