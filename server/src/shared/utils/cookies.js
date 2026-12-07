/** The refresh token lives in an httpOnly cookie, scoped to the auth routes. */
export function setRefreshCookie(res, token, config) {
  const { name, path, sameSite, secure, domain } = config.auth.refreshCookie;

  res.cookie(name, token, {
    httpOnly: true,
    secure,
    sameSite,
    path,
    domain,
    maxAge: config.auth.refreshTtlDays * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res, config) {
  const { name, path, sameSite, secure, domain } = config.auth.refreshCookie;

  res.clearCookie(name, { httpOnly: true, secure, sameSite, path, domain });
}

export function readRefreshCookie(req, config) {
  return req.cookies?.[config.auth.refreshCookie.name];
}
