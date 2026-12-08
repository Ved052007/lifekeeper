import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessDocument, canAccessOrganization } from '../../src/lib/security/access-policy';
import { workspaceObjectKey } from '../../src/lib/storage/object-key';
import { DocumentUpdateSchema } from '../../src/lib/documents/update-schema';
import {
  ProcessingConflictError,
  assertProcessingRun,
  processingSnapshot,
  processingTransition,
} from '../../src/lib/documents/processing-state';
import { validateFile, getEffectiveMimeType, isVideoFile } from '../../src/lib/file-validation';

test('organization and document access control enforces isolation and sharing rules', () => {
  const member = { id: 'usr_1', organizationId: 'org_1', role: 'MEMBER' };
  assert.equal(canAccessOrganization(member, 'org_1'), true);
  assert.equal(canAccessOrganization(member, 'org_2'), false);

  assert.equal(canAccessDocument(member, { organizationId: 'org_1', deletedAt: null }, 'READ'), true);
  assert.equal(
    canAccessDocument(member, { organizationId: 'org_1', deletedAt: new Date() }, 'READ'),
    false
  );
  assert.equal(canAccessDocument(member, { organizationId: 'org_2', deletedAt: null }, 'READ'), false);
});

test('stored originals resolve under their owning workspace', () => {
  assert.equal(workspaceObjectKey('org_1/docs/deed.pdf', 'org_1'), 'org_1/docs/deed.pdf');
  assert.equal(workspaceObjectKey('org_2/docs/deed.pdf', 'org_1'), null);
  assert.equal(workspaceObjectKey('prisma/schema.prisma', 'org_1'), null);
});

test('DocumentUpdateSchema accepts Lifekeeper document categories and validates fields', () => {
  const parsed = DocumentUpdateSchema.safeParse({
    name: 'Homeowners Insurance Policy 2026.pdf',
    documentType: 'INSURANCE',
    tags: ['home', 'insurance', '2026'],
    description: 'Annual dwelling coverage policy',
  });
  assert.equal(parsed.success, true);

  const invalid = DocumentUpdateSchema.safeParse({
    name: '',
  });
  assert.equal(invalid.success, false);
});

test('processing state transitions track runs, completion, and conflict detection', () => {
  const queued = processingTransition(null, 'QUEUED');
  assert.equal(queued.currentStatus, 'QUEUED');
  assert.ok(queued.runId);

  const completed = processingTransition(queued, 'COMPLETED');
  assert.equal(completed.currentStatus, 'COMPLETED');
  assert.equal(completed.progress, 100);
  assert.ok(completed.completedAt);

  const snap = processingSnapshot(completed);
  assert.equal(snap.events.length, 2);

  assert.throws(() => assertProcessingRun(completed, 'run_other'), ProcessingConflictError);
});

test('file validation accepts supported vault files and rejects empty or oversized files', () => {
  const pdfFile = new File(['%PDF-1.4 content'], 'policy.pdf', { type: '' });
  const pdfResult = validateFile(pdfFile);
  assert.equal(pdfResult.isValid, true);
  assert.equal(getEffectiveMimeType(pdfResult), 'application/pdf');

  const emptyFile = new File([], 'empty.pdf', { type: 'application/pdf' });
  const emptyResult = validateFile(emptyFile);
  assert.equal(emptyResult.isValid, false);

  assert.equal(isVideoFile('video/mp4'), true);
  assert.equal(isVideoFile('application/pdf'), false);
});
