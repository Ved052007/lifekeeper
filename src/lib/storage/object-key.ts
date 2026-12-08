const segment = /^[a-z0-9_-][a-z0-9._-]*$/i;

export function validStorageOrganization(organizationId: string) {
  return segment.test(organizationId);
}

/** Resolve a document row's legacy filename within its owning workspace. */
export function workspaceObjectKey(filePath: string, organizationId: string): string | null {
  if (!validStorageOrganization(organizationId)) return null;
  const parts = filePath.replace(/^\/+/, '').replace(/^documents\//, '').split('/');
  if (!parts.every(part => segment.test(part))) return null;
  if (parts.length === 1) return `${organizationId}/docs/${parts[0]}`;
  return parts[0] === organizationId ? parts.join('/') : null;
}
