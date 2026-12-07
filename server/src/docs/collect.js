/**
 * Reads the routes off the Express routers themselves.
 *
 * The API document is not a second list of endpoints: it is built from the
 * routers the app actually mounts, so a route cannot exist in one and not the
 * other. What a route needs - a session, a role, a permission, a validated
 * body - is read off the middleware the route already uses: `requireAuth`,
 * `requireRole`, `requirePermission` and `validate` each carry a `docs` note.
 */

const MERGED_LISTS = ['roles', 'permissions'];

function mergeNote(target, note) {
  if (!note) return target;

  for (const [key, value] of Object.entries(note)) {
    if (MERGED_LISTS.includes(key)) {
      target[key] = [...(target[key] ?? []), ...value];
    } else {
      target[key] = value;
    }
  }

  return target;
}

/** Every operation one router defines, with the notes of the middleware above it. */
export function collectRouterOperations(router) {
  const inherited = {};
  const operations = [];

  for (const layer of router.stack ?? []) {
    if (layer.route) {
      const note = mergeNote({ ...inherited }, null);
      for (const entry of layer.route.stack ?? []) mergeNote(note, entry.handle?.docs);

      for (const method of Object.keys(layer.route.methods ?? {})) {
        if (!layer.route.methods[method]) continue;
        operations.push({ method: method.toUpperCase(), path: layer.route.path, note });
      }
    } else {
      // A `router.use(...)` guard applies to every route mounted after it.
      mergeNote(inherited, layer.handle?.docs);
    }
  }

  return operations;
}

export function joinPaths(mount, path) {
  const joined = `${mount ?? ''}${path ?? ''}`.replace(/\/{2,}/g, '/');
  const trimmed = joined.length > 1 && joined.endsWith('/') ? joined.slice(0, -1) : joined;

  return trimmed === '' ? '/' : trimmed;
}

/** Express writes `:id`; OpenAPI writes `{id}`. */
export function toOpenApiPath(path) {
  return path.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
}

/** Every operation in the app, with its full path and the tag its mount carries. */
export function collectApiOperations(routeTable) {
  return routeTable.flatMap((entry) =>
    collectRouterOperations(entry.router).map((operation) => ({
      ...operation,
      fullPath: toOpenApiPath(joinPaths(entry.path, operation.path)),
      tag: entry.tag,
    })),
  );
}
