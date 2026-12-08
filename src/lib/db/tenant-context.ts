export class TenantContext {
  public readonly organizationId: string

  constructor(organizationId: string) {
    if (!organizationId) {
      throw new Error('TenantContext requires an organizationId')
    }
    this.organizationId = organizationId
  }

  scopeWhere<T extends Record<string, any>>(where?: T): T & { organizationId: string } {
    return {
      ...(where || ({} as T)),
      organizationId: this.organizationId,
    }
  }
}

export function createTenantContext(organizationId: string): TenantContext {
  return new TenantContext(organizationId)
}
