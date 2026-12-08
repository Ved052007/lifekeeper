/** Paths produced by the generic attachment uploader. Vault files use document routes. */
export function isGenericAttachmentPath(path: string, organizationId: string): boolean {
  if (!organizationId || !path.startsWith(`${organizationId}/`)) return false
  const relativePath = path.slice(organizationId.length + 1)
  return /^(?:docs\/|images\/(?:logo|banner|contact-profile|contact)\/)\d+_[a-z0-9]{1,13}\.[a-z0-9]+$/.test(relativePath)
}
