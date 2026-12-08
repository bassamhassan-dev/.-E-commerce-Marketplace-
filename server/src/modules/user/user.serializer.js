/**
 * What the API is allowed to say about a user. Nothing secret ever leaves
 * through this function, so controllers never spread a raw document.
 */
export function serializeUser(user) {
  if (!user) return null;

  return {
    id: String(user._id ?? user.id),
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: Boolean(user.emailVerifiedAt),
    googleLinked: Boolean(user.googleId),
    googleEmail: user.googleEmail ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
