import { AccountDeletionService } from '@/lib/account-deletion';
import { db } from '@/lib/db';
import { supabaseAdmin } from '@/lib/supabase';
import { defaultNamespaceManager } from '@/lib/ai/services/pinecone-namespace-manager';
jest.mock('@/lib/db', () => ({ db: { organization: { update: jest.fn() }, user: { findMany: jest.fn().mockResolvedValue([]) }, profile: { updateMany: jest.fn() }, subscription: { findMany: jest.fn().mockResolvedValue([]) }, accountDeletion: { findUnique: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) }, accountDeletionAudit: { create: jest.fn() }, $transaction: jest.fn() } }));
jest.mock('@/lib/stripe-server', () => ({ stripe: {} }));
jest.mock('@clerk/nextjs/server', () => ({ clerkClient: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabaseAdmin: { storage: { from: jest.fn() } } }));
jest.mock('@/lib/ai/services/pinecone-namespace-manager', () => ({ defaultNamespaceManager: { deleteOrganizationNamespaces: jest.fn() } }));
const list = jest.fn(); const remove = jest.fn();
const deletion = { id: 'deletion-a', organizationId: 'org-a', status: 'SOFT_DELETED', softDeletedAt: new Date('2026-01-01'), scheduledHardDeleteAt: new Date('2026-02-01'), requestedAt: new Date('2026-01-01') };
beforeEach(() => { jest.clearAllMocks(); (db.accountDeletion.findUnique as jest.Mock).mockResolvedValue(deletion); (supabaseAdmin!.storage.from as jest.Mock).mockReturnValue({ list, remove }); });
test('the grace period is enforced before any external deletion or database mutation', async () => {
  (db.accountDeletion.findUnique as jest.Mock).mockResolvedValue({ ...deletion, scheduledHardDeleteAt: new Date('2999-01-01') });
  await expect(new AccountDeletionService().performHardDeletion('deletion-a')).rejects.toThrow('grace period');
  expect(list).not.toHaveBeenCalled(); expect(db.$transaction).not.toHaveBeenCalled();
});
test('storage failures retain database records and mark deletion retryable', async () => {
  list.mockResolvedValue({ data: null, error: new Error('Storage unavailable') });
  await expect(new AccountDeletionService().performHardDeletion('deletion-a')).rejects.toThrow('Storage unavailable');
  expect(db.$transaction).not.toHaveBeenCalled(); expect(defaultNamespaceManager.deleteOrganizationNamespaces).not.toHaveBeenCalled();
  expect(db.accountDeletion.updateMany).toHaveBeenCalledWith({ where: { id: 'deletion-a', status: 'SOFT_DELETED', softDeletedAt: expect.any(Date) }, data: { status: 'FAILED' } });
});

test('scheduling and cancelling do not remove identity, data, or subscriptions', async () => {
  const accountDeletion = {
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ id: 'scheduled' }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const tx = { accountDeletion, accountDeletionAudit: { create: jest.fn() } };
  (db.$transaction as jest.Mock).mockImplementation(fn => fn(tx));
  const service = new AccountDeletionService();
  const result = await service.initiateAccountDeletion({ organizationId: 'org', userId: 'clerk', requestedBy: 'owner' });
  expect(result.status).toBe('SCHEDULED');
  expect(result.scheduledHardDeleteAt!.getTime()).toBeGreaterThan(Date.now() + 29 * 86400000);
  expect(await service.cancelAccountDeletion(result.accountDeletionId, 'owner')).toBe(true);
  expect(accountDeletion.updateMany).toHaveBeenCalledWith({
    where: { id: 'scheduled', status: 'SCHEDULED', scheduledHardDeleteAt: { gt: expect.any(Date) } },
    data: { status: 'CANCELLED' }
  });
  expect(db.subscription.findMany).not.toHaveBeenCalled();
  expect(list).not.toHaveBeenCalled();
});

test('a stale purge cannot proceed if its conditional claim loses', async () => {
  (db.accountDeletion.findUnique as jest.Mock).mockResolvedValue({ ...deletion, status: 'SCHEDULED' });
  (db.accountDeletion.updateMany as jest.Mock).mockResolvedValueOnce({ count: 0 });
  await expect(new AccountDeletionService().performHardDeletion(deletion.id)).rejects.toThrow('no longer pending');
  expect(db.subscription.findMany).not.toHaveBeenCalled();
  expect(list).not.toHaveBeenCalled();
});
