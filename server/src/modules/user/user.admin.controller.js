import { sendSuccess } from '../../shared/utils/response.js';
import { serializeUser } from './user.serializer.js';

function adminRow(user) {
  return {
    ...serializeUser(user),
    status: user.deletedAt ? 'deleted' : user.status,
    suspendedAt: user.suspendedAt ?? null,
    suspensionReason: user.suspensionReason ?? null,
    deletedAt: user.deletedAt ?? null,
    lastLoginAt: user.lastLoginAt ?? null,
    // The capabilities this account holds on top of its role, so the panel can
    // show what was granted rather than only what was granted to the role.
    permissions: user.permissions ?? [],
  };
}

export function createUserAdminController({ service }) {
  return {
    async list(req, res) {
      const { rows, total, page, limit } = await service.list(req.query);

      return sendSuccess(res, { users: rows.map(adminRow), total, page, limit });
    },

    async suspend(req, res) {
      const user = await service.suspend(req, req.params.id, req.body);

      return sendSuccess(res, { user: adminRow(user) });
    },

    async reactivate(req, res) {
      const user = await service.reactivate(req, req.params.id);

      return sendSuccess(res, { user: adminRow(user) });
    },

    async setPermissions(req, res) {
      const user = await service.setPermissions(req, req.params.id, req.body);

      return sendSuccess(res, { user: adminRow(user) });
    },

    async changeRole(req, res) {
      const user = await service.changeRole(req, req.params.id, req.body);

      return sendSuccess(res, { user: adminRow(user) });
    },

    async remove(req, res) {
      const user = await service.remove(req, req.params.id);

      return sendSuccess(res, { user: adminRow(user) });
    },
  };
}
