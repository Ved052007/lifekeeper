import path from 'path';
import { canAccessDocument, canAccessOrganization } from '@/lib/security/access-policy';
import { readLocalUploadWithFallback, removeWorkspaceLocalUpload, uploadToLocal } from '@/lib/local-storage';
import { hashSharePassword, isShareActive, verifySharePassword } from '@/lib/security/share-password';
import {
  ProcessingConflictError,
  assertProcessingRun,
  processingSnapshot,
  processingTransition,
} from '@/lib/documents/processing-state';

describe('Lifekeeper Document Security & Access Policy', () => {
  test('canAccessOrganization enforces matching organization boundaries', () => {
    const user = { id: 'user_1', organizationId: 'org_a', role: 'MEMBER' };

    expect(canAccessOrganization(user, 'org_a')).toBe(true);
    expect(canAccessOrganization(user, 'org_b')).toBe(false);
    expect(canAccessOrganization(null, 'org_a')).toBe(false);
    expect(canAccessOrganization(user, null)).toBe(false);
  });

  test('canAccessDocument denies soft-deleted and cross-organization documents unless explicitly shared', () => {
    const user = { id: 'user_1', organizationId: 'org_a', role: 'MEMBER' };

    expect(
      canAccessDocument(user, { organizationId: 'org_a', deletedAt: null }, 'READ')
    ).toBe(true);

    expect(
      canAccessDocument(user, { organizationId: 'org_a', deletedAt: new Date() }, 'READ')
    ).toBe(false);

    expect(
      canAccessDocument(user, { organizationId: 'org_b', deletedAt: null }, 'READ')
    ).toBe(false);

    const futureDate = new Date(Date.now() + 60_000).toISOString();
    expect(
      canAccessDocument(
        user,
        {
          organizationId: 'org_b',
          deletedAt: null,
          sharing: {
            permissions: [{ userId: 'user_1', permission: 'READ', expiresAt: futureDate }],
          },
        },
        'READ'
      )
    ).toBe(true);

    expect(
      canAccessDocument(
        user,
        {
          organizationId: 'org_b',
          deletedAt: null,
          sharing: {
            permissions: [
              { userId: 'user_1', permission: 'READ', expiresAt: '2020-01-01T00:00:00.000Z' },
            ],
          },
        },
        'READ'
      )
    ).toBe(false);
  });

  test('local storage reads and deletes originals only inside the owning workspace', async () => {
    const upload = await uploadToLocal(new File(['synthetic policy'], 'policy.txt'), 'org_fixture_a');
    if (!upload.path) throw new Error('Private upload fixture failed');
    try {
      expect((await readLocalUploadWithFallback(upload.path, 'org_fixture_a'))?.buffer.toString()).toBe('synthetic policy');
      expect(await readLocalUploadWithFallback(upload.path, 'org_fixture_b')).toBeNull();
      expect(await removeWorkspaceLocalUpload(upload.path, 'org_fixture_b')).toBe(false);
      expect(await readLocalUploadWithFallback(path.resolve('package.json'), 'org_fixture_a')).toBeNull();
    } finally {
      expect(await removeWorkspaceLocalUpload(upload.path, 'org_fixture_a')).toBe(true);
    }
    expect(await readLocalUploadWithFallback(upload.path, 'org_fixture_a')).toBeNull();
  });

  test('share password hashing and expiration checks behave securely', async () => {
    const hash = await hashSharePassword('vault-secret-123');
    expect(hash).toContain(':');
    await expect(verifySharePassword('vault-secret-123', hash)).resolves.toBe(true);
    await expect(verifySharePassword('wrong-password', hash)).resolves.toBe(false);
    await expect(verifySharePassword('vault-secret-123', 'malformed')).resolves.toBe(false);

    expect(isShareActive({ isShared: false })).toBe(false);
    expect(
      isShareActive({ isShared: true, expiresAt: '2020-01-01T00:00:00.000Z' })
    ).toBe(false);
    expect(
      isShareActive({ isShared: true, expiresAt: new Date(Date.now() + 60_000).toISOString() })
    ).toBe(true);
  });

  test('processing run assertions prevent stale or cancelled runs from mutating state', () => {
    const queued = processingTransition({}, 'QUEUED');
    const processing = processingTransition(queued, 'PROCESSING', null, { progress: 40 });
    expect(processing.runId).toBe(queued.runId);
    expect(processing.progress).toBe(40);

    expect(() => assertProcessingRun(processing, queued.runId!)).not.toThrow();
    expect(() => assertProcessingRun(processing, 'run_stale')).toThrow(ProcessingConflictError);

    const cancelled = processingTransition(processing, 'CANCELLED', 'User cancelled');
    expect(processingSnapshot(cancelled).currentStatus).toBe('CANCELLED');
    expect(() => assertProcessingRun(cancelled, processing.runId!)).toThrow(ProcessingConflictError);
  });
});
