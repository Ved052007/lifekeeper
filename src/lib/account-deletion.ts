/** Schedule deletion without changing the account until the recovery deadline. */

import { supabaseAdmin } from '@/lib/supabase';
import { defaultNamespaceManager } from '@/lib/ai/services/pinecone-namespace-manager';
import { db } from '@/lib/db';
import { stripe } from '@/lib/stripe-server';
import { clerkClient as clerkClientInstance } from '@clerk/nextjs/server';
import { DeletionStatus, DeletionType, DeletionAction } from '@prisma/client';

export interface AccountDeletionRequest {
  organizationId: string;
  userId?: string;
  requestedBy: string;
  requestedByEmail?: string;
  reason?: string;
  deletionType?: DeletionType;
  gracePeriodDays?: number; // Default: 30 days
}

export interface DeletionResult {
  accountDeletionId: string;
  status: DeletionStatus;
  softDeletedAt?: Date;
  scheduledHardDeleteAt?: Date;
  message: string;
  auditTrail: string[];
}

export class AccountDeletionService {
  private readonly DEFAULT_GRACE_PERIOD_DAYS = 30;

  /**
   * Initiate account deletion process
   */
  async initiateAccountDeletion(request: AccountDeletionRequest): Promise<DeletionResult> {
    const days = request.gracePeriodDays ?? this.DEFAULT_GRACE_PERIOD_DAYS;
    if (!Number.isInteger(days) || days < 1 || days > 90) throw new Error('Invalid grace period');
    const scheduledHardDeleteAt = new Date(Date.now() + days * 86_400_000);
    // A second pending request could purge an account after its owner cancelled the first.
    const accountDeletion = await db.$transaction(async tx => {
      const existing = await tx.accountDeletion.findFirst({
        where: { organizationId: request.organizationId, status: { in: ['REQUESTED', 'SCHEDULED', 'SOFT_DELETED', 'FAILED'] } }
      });
      if (existing) throw new Error('Deletion already pending');
      return tx.accountDeletion.create({
        data: {
          organizationId: request.organizationId,
          userId: request.userId,
          status: DeletionStatus.SCHEDULED,
          deletionType: request.deletionType ?? DeletionType.USER_INITIATED,
          reason: request.reason,
          requestedBy: request.requestedBy,
          requestedByEmail: request.requestedByEmail,
          scheduledHardDeleteAt,
          auditTrail: { create: {
            action: DeletionAction.REQUEST_CREATED, dataType: 'account_deletion',
            performedBy: request.requestedBy, details: { days, scheduledHardDeleteAt: scheduledHardDeleteAt.toISOString() }
          } }
        }
      });
    }, { isolationLevel: 'Serializable' });

    return {
      accountDeletionId: accountDeletion.id,
      status: DeletionStatus.SCHEDULED,
      scheduledHardDeleteAt,
      message: 'Deletion scheduled. You can cancel from your profile before the deadline.',
      auditTrail: ['Deletion scheduled. Your account, data and billing remain active during the recovery period.']
    };
  }

  /**
   * Cancel all active subscriptions for organization
   */
  private async cancelActiveSubscriptions(organizationId: string): Promise<void> {
    const activeSubscriptions = await db.subscription.findMany({
      where: {
        organizationId,
        status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] }
      }
    });

    for (const subscription of activeSubscriptions) {
      if (subscription.stripeSubscriptionId) {
        await stripe.subscriptions.cancel(subscription.stripeSubscriptionId);
      }

      // Update in database
      await db.subscription.update({
        where: { id: subscription.id },
        data: {
          status: 'CANCELED',
          cancelAtPeriodEnd: true,
          canceledAt: new Date(),
          updatedAt: new Date()
        }
      });
    }
  }

  /**
   * Process Stripe customer (anonymize but retain for compliance)
   */
  private async processStripeCustomer(stripeCustomerId: string, accountDeletionId: string): Promise<void> {
    try {
      // Mark customer as deleted in metadata (don't actually delete)
      await stripe.customers.update(stripeCustomerId, {
        email: `deleted_${stripeCustomerId}@deleted.local`,
        name: 'DELETED CUSTOMER',
        metadata: {
          deleted: 'true',
          deletedAt: new Date().toISOString(),
          accountDeletionId
        }
      });

      // Remove payment methods
      const paymentMethods = await stripe.paymentMethods.list({
        customer: stripeCustomerId
      });

      for (const pm of paymentMethods.data) {
        try {
          await stripe.paymentMethods.detach(pm.id);
        } catch (detachError) {
          console.warn(`Failed to detach payment method ${pm.id}:`, detachError);
        }
      }

      await db.accountDeletion.update({
        where: { id: accountDeletionId },
        data: { stripeCustomerProcessed: true }
      });

      await this.createAuditEntry(accountDeletionId, DeletionAction.STRIPE_CUSTOMER_PROCESSED, {
        dataType: 'stripe_customer',
        details: {
          stripeCustomerId,
          paymentMethodsRemoved: paymentMethods.data.length
        }
      });

    } catch (error) {
      console.error('Error processing Stripe customer:', error);
      throw new Error(`Failed to process Stripe customer: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Delete user from Clerk
   */
  private async deleteClerkUser(userId: string, accountDeletionId: string): Promise<void> {
    try {
      const clerkClient = await clerkClientInstance();
      await clerkClient.users.deleteUser(userId);

      await db.accountDeletion.update({
        where: { id: accountDeletionId },
        data: { clerkUserDeleted: true }
      });

      await this.createAuditEntry(accountDeletionId, DeletionAction.CLERK_USER_DELETED, {
        dataType: 'clerk_user',
        details: {
          userId,
          deletedAt: new Date().toISOString()
        }
      });

    } catch (error) {
      // Retrying a purge after a provider success may find the identity already gone.
      if ((error as { status?: number })?.status !== 404) throw error;
    }
  }

  /**
   * Anonymize PII data while maintaining referential integrity
   */
  private async anonymizePIIData(organizationId: string, accountDeletionId: string): Promise<void> {
    const anonymizedAt = new Date();
    const anonymizeId = (id: string) => `deleted_${id}`;

    // Anonymize organization
    await db.organization.update({
      where: { id: organizationId },
      data: {
        name: `DELETED_ORGANIZATION_${organizationId.slice(-8)}`,
        billingEmail: `${anonymizeId(organizationId)}@deleted.local`,
        deletedAt: anonymizedAt
      }
    });

    // Anonymize users
    const users = await db.user.findMany({
      where: { organizationId }
    });

    for (const user of users) {
      await db.user.update({
        where: { id: user.id },
        data: {
          email: `${anonymizeId(user.id)}@deleted.local`,
          firstName: 'DELETED',
          lastName: 'USER',
          imageUrl: null,
          deletedAt: anonymizedAt
        }
      });
    }

    // Anonymize profiles
    await db.profile.updateMany({
      where: { organizationId },
      data: {
        companyName: 'DELETED_COMPANY',
        primaryContactEmail: `${anonymizeId(organizationId)}@deleted.local`,
        primaryContactName: 'DELETED CONTACT',
        primaryContactPhone: null,
        website: null,
        addressLine1: null,
        addressLine2: null,
        city: null,
        state: null,
        zipCode: null,
        deletedAt: anonymizedAt
      }
    });

    await this.createAuditEntry(accountDeletionId, DeletionAction.PII_ANONYMIZED, {
      dataType: 'pii_data',
      recordsAffected: users.length + 1, // +1 for organization
      details: {
        organizationId,
        usersAnonymized: users.length,
        anonymizedAt: anonymizedAt.toISOString()
      }
    });
  }

  /**
   * Perform hard deletion after grace period
   */
  async performHardDeletion(accountDeletionId: string): Promise<void> {
    const accountDeletion = await db.accountDeletion.findUnique({
      where: { id: accountDeletionId }, include: { organization: true }
    });

    if (!accountDeletion) {
      throw new Error('Account deletion record not found');
    }

    const hardDeletedAt = new Date();
    if (!accountDeletion.scheduledHardDeleteAt || accountDeletion.scheduledHardDeleteAt > hardDeletedAt) {
      throw new Error('Account deletion grace period has not ended');
    }
    // Claim only a due, uncancelled request. A stale cron result cannot override cancellation.
    const claimed = await db.accountDeletion.updateMany({
      where: { id: accountDeletionId, ...this.dueFilter(hardDeletedAt) },
      data: { status: 'SOFT_DELETED', softDeletedAt: hardDeletedAt }
    });
    if (claimed.count !== 1) throw new Error('Deletion is no longer pending');

    try {
      // Hard delete non-compliance data
      const organizationId = accountDeletion.organizationId;

      // Repeat this idempotent step after a partial purge, even if the organization is already marked deleted.
      await this.anonymizePIIData(organizationId, accountDeletionId);
      await this.cancelActiveSubscriptions(organizationId);
      if (accountDeletion.organization?.stripeCustomerId && !accountDeletion.stripeCustomerProcessed) {
        await this.processStripeCustomer(accountDeletion.organization.stripeCustomerId, accountDeletionId);
      }
      if (accountDeletion.userId && !accountDeletion.clerkUserDeleted) {
        await this.deleteClerkUser(accountDeletion.userId, accountDeletionId);
      }
      await this.purgeOrganizationAssets(organizationId);
      await db.$transaction(async tx => {
        const where = { organizationId };
        await tx.lifeReminder.deleteMany({ where });
        await tx.lifeAsset.deleteMany({ where });
        await tx.personalWarranty.deleteMany({ where });
        await tx.personalBill.deleteMany({ where });
        await tx.personalSubscription.deleteMany({ where });
        await tx.lifeProfile.deleteMany({ where });
        await tx.savedSearch.deleteMany({ where });
        await tx.conversation.deleteMany({ where });
        await tx.document.deleteMany({ where });
        await tx.folder.deleteMany({ where });
        await tx.activity.deleteMany({ where: { user: { organizationId } } });
        await tx.apiKey.deleteMany({ where });
        await tx.profile.deleteMany({ where });
        await tx.user.deleteMany({ where });
        await tx.organization.update({ where: { id: organizationId }, data: { name: `HARD_DELETED_${organizationId.slice(-8)}`, deletedAt: hardDeletedAt } });
        await tx.accountDeletion.update({ where: { id: accountDeletionId }, data: { status: DeletionStatus.HARD_DELETED, hardDeletedAt } });
      });

      await this.createAuditEntry(accountDeletionId, DeletionAction.DATA_HARD_DELETED, {
        dataType: 'all',
        details: {
          organizationId,
          hardDeletedAt: hardDeletedAt.toISOString(),
          retainedForCompliance: ['subscriptions', 'usageRecords', 'accountDeletions', 'stripe_records']
        }
      });

      await this.createAuditEntry(accountDeletionId, DeletionAction.DELETION_COMPLETED, {
        dataType: 'account_deletion',
        details: {
          completedAt: hardDeletedAt.toISOString(),
          totalProcessingDays: Math.ceil((hardDeletedAt.getTime() - accountDeletion.requestedAt.getTime()) / (1000 * 60 * 60 * 24))
        }
      });

    } catch (error) {
      await db.accountDeletion.updateMany({
        where: { id: accountDeletionId, status: 'SOFT_DELETED', softDeletedAt: hardDeletedAt },
        data: { status: DeletionStatus.FAILED }
      });

      await this.createAuditEntry(accountDeletionId, DeletionAction.DELETION_FAILED, {
        dataType: 'hard_deletion',
        details: { error: error instanceof Error ? error.message : String(error) },
        success: false,
        errorMessage: error instanceof Error ? error.message : String(error)
      });

      throw error;
    }
  }

  /**
   * Cancel account deletion request
   */
  async cancelAccountDeletion(accountDeletionId: string, cancelledBy: string): Promise<boolean> {
    return db.$transaction(async tx => {
      const cancelled = await tx.accountDeletion.updateMany({
        where: { id: accountDeletionId, status: 'SCHEDULED', scheduledHardDeleteAt: { gt: new Date() } },
        data: { status: 'CANCELLED' }
      });
      if (!cancelled.count) return false;
      await tx.accountDeletionAudit.create({
        data: { accountDeletionId, action: DeletionAction.DELETION_CANCELLED,
          dataType: 'account_deletion', performedBy: cancelledBy }
      });
      return true;
    });
  }

  private dueFilter(now: Date) {
    return {
      scheduledHardDeleteAt: { lte: now },
      OR: [
        { status: DeletionStatus.SCHEDULED },
        { status: DeletionStatus.FAILED, softDeletedAt: { not: null } },
        // Legacy soft deletions and expired worker leases are retryable.
        { status: DeletionStatus.SOFT_DELETED, softDeletedAt: { lte: new Date(now.getTime() - 3_600_000) } }
      ]
    };
  }

  /**
   * Get pending hard deletions
   */
  async getPendingHardDeletions(): Promise<Array<{ id: string; organizationId: string; scheduledHardDeleteAt: Date }>> {
    const now = new Date();

    const pending = await db.accountDeletion.findMany({
      where: this.dueFilter(now),
      select: { id: true, organizationId: true, scheduledHardDeleteAt: true }
    });
    return pending.filter((row): row is typeof row & { scheduledHardDeleteAt: Date } => row.scheduledHardDeleteAt !== null);
  }

  private async purgeOrganizationAssets(organizationId: string): Promise<void> {
    if (!supabaseAdmin) throw new Error('Storage must be configured before permanent deletion');
    const bucket = supabaseAdmin.storage.from('documents');
    // Remove every object under both historical tenant prefixes, including unreferenced uploads.
    const visit = async (prefix: string, depth = 0): Promise<void> => {
      if (depth > 30) throw new Error('Storage hierarchy exceeds deletion depth limit');
      const files: string[] = [];
      const folders: string[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await bucket.list(prefix, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } });
        if (error || !data) throw error || new Error('Unable to list account storage');
        for (const object of data) {
          if (object.name.includes('/') || object.name === '..') throw new Error('Invalid storage object name');
          const path = `${prefix}/${object.name}`;
          if (object.id) files.push(path); else folders.push(path);
        }
        if (data.length < 1000) break;
      }
      for (const folder of folders) await visit(folder, depth + 1);
      for (let start = 0; start < files.length; start += 100) {
        const { error } = await bucket.remove(files.slice(start, start + 100));
        if (error) throw error;
      }
    };
    await visit(organizationId);
    await visit(`documents/${organizationId}`);
    await defaultNamespaceManager.deleteOrganizationNamespaces(organizationId);
    if (process.env.ENABLE_PGVECTOR_FALLBACK === 'true') {
      await db.$executeRaw`DELETE FROM document_vectors WHERE organization_id = ${organizationId}`;
    }
  }

  /**
   * Create audit entry
   */
  private async createAuditEntry(
    accountDeletionId: string,
    action: DeletionAction,
    data: {
      dataType: string;
      recordsAffected?: number;
      details?: any;
      performedBy?: string;
      success?: boolean;
      errorMessage?: string;
    }
  ): Promise<void> {
    await db.accountDeletionAudit.create({
      data: {
        accountDeletionId,
        action,
        dataType: data.dataType,
        recordsAffected: data.recordsAffected,
        details: data.details,
        performedBy: data.performedBy,
        success: data.success ?? true,
        errorMessage: data.errorMessage
      }
    });
  }
}

export const accountDeletionService = new AccountDeletionService();
