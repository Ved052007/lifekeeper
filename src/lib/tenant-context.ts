import { db } from './db'

export type TransactionClient = Parameters<Parameters<typeof db.$transaction>[0]>[0]

/**
 * TenantContext class for managing multi-tenant database operations
 * Ensures Row-Level Security (RLS) policies and tenant isolation are enforced
 * by setting transaction-local organization context.
 */
export class TenantContext {
  private organizationId: string

  constructor(organizationId: string) {
    if (!organizationId) {
      throw new Error('TenantContext requires a non-empty organizationId')
    }
    this.organizationId = organizationId
  }

  /**
   * Execute a database operation within the organization context.
   * Uses an explicit Prisma transaction with PostgreSQL transaction-local configuration (is_local = true).
   * This guarantees that:
   * 1. A single dedicated database connection is pinned for the entire operation.
   * 2. The tenant context cannot leak to other pooled connections (e.g. PgBouncer / Supabase pooler).
   * 3. The context automatically expires when the transaction completes or rolls back.
   */
  async executeInContext<T>(
    operation: (tx: TransactionClient) => Promise<T>
  ): Promise<T> {
    return await db.$transaction(async (tx) => {
      // Set transaction-local organization context (is_local = true)
      await tx.$executeRaw`SELECT set_config('app.current_organization_id', ${this.organizationId}, true)`
      return await operation(tx)
    })
  }

  /**
   * Get the current organization ID
   */
  getOrganizationId(): string {
    return this.organizationId
  }

  /**
   * Create a new tenant context for a different organization
   */
  static forOrganization(organizationId: string): TenantContext {
    return new TenantContext(organizationId)
  }
}

/**
 * Helper function to create a tenant-scoped database client
 * This is the recommended way to interact with the database in multi-tenant operations
 */
export function createTenantDb(organizationId: string) {
  const context = new TenantContext(organizationId)
  
  return {
    // Wrapper for Prisma operations that automatically sets tenant context
    executeInContext: context.executeInContext.bind(context),
    
    // Direct access to the underlying Prisma client (use with caution)
    prisma: db,
    
    // Get the organization ID
    organizationId: context.getOrganizationId(),
  }
}

/**
 * Type for tenant-scoped database operations
 */
export type TenantDb = ReturnType<typeof createTenantDb>