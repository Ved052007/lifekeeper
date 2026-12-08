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
