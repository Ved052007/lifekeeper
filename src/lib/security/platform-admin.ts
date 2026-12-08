export function isPlatformAdminId(
  userId?: string | null,
  allowlist?: string
): boolean {
  if (!userId) return false;
  const rawList =
    allowlist !== undefined
      ? allowlist
      : process.env.PLATFORM_ADMIN_USER_IDS ||
        process.env.PLATFORM_ADMIN_CLERK_IDS ||
        process.env.ADMIN_USER_IDS ||
        '';
  const configured = rawList
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  if (configured.length === 0) {
    return false;
  }
  return configured.includes(userId);
}

export function isPlatformAdmin(userId?: string | null): boolean {
  return isPlatformAdminId(userId);
}

export class PlatformAccessError extends Error {
  constructor(readonly status: 401 | 403) {
    super(status === 401 ? 'Unauthorized' : 'Platform administrator access required');
  }
}

export function assertPlatformAdmin(userId?: string | null): asserts userId is string {
  if (!userId) throw new PlatformAccessError(401);
  if (!isPlatformAdminId(userId)) throw new PlatformAccessError(403);
}
