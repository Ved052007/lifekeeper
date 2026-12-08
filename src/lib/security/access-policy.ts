export { isPlatformAdminId } from './platform-admin';

export type AccessPermission = 'READ' | 'WRITE' | 'DELETE' | 'SHARE' | 'COMMENT';

export function canWriteRecords(role: string | null | undefined): boolean {
  return role === 'OWNER' || role === 'ADMIN' || role === 'MEMBER';
}

export function canAccessOrganization(
  user: { organizationId?: string | null; role?: string | null } | null | undefined,
  organizationId?: string | null
): boolean {
  if (!user || !organizationId) return false;
  return user.organizationId === organizationId;
}

export function canAccessDocument(
  user: { id?: string; organizationId?: string | null; role?: string | null } | null | undefined,
  document: { organizationId?: string | null; uploadedById?: string | null; deletedAt?: Date | string | null; sharing?: any } | null | undefined,
  permission: AccessPermission = 'READ'
): boolean {
  if (!user || !document) return false;
  if (document.deletedAt) return false;
  if (user.role === 'VIEWER' && permission !== 'READ') return false;

  const perms = (document.sharing as any)?.permissions;
  const now = Date.now();
  const hasExplicitGrant = (requiredPerm?: AccessPermission) =>
    Array.isArray(perms) &&
    Boolean(user.id) &&
    perms.some(
      (p: any) =>
        p.userId === user.id &&
        (!p.expiresAt || new Date(p.expiresAt).getTime() > now) &&
        (!requiredPerm || p.permission === requiredPerm)
    );

  const sameOrg = Boolean(user.organizationId && document.organizationId === user.organizationId);
  if (!sameOrg) {
    // Allow cross-organization access only with an explicit, unexpired permission grant.
    if (permission === 'READ') {
      return hasExplicitGrant();
    }
    return false;
  }

  // Organization members can read non-deleted documents in their own organization.
  if (permission === 'READ') {
    return true;
  }

  // Uploader and organization admins/owners can mutate/delete/share.
  if (user.id && document.uploadedById && document.uploadedById === user.id) {
    return true;
  }
  if (user.role === 'OWNER' || user.role === 'ADMIN') {
    return true;
  }

  // Otherwise require an explicit, unexpired permission grant matching the operation.
  return hasExplicitGrant(permission);
}
