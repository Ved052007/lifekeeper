import { isGenericAttachmentPath } from '@/lib/storage/attachment-path';

test('accepts the existing generic upload formats for the workspace', () => {
  expect(isGenericAttachmentPath('org-a/docs/1795860000000_a1b2c3.pdf', 'org-a')).toBe(true);
  expect(isGenericAttachmentPath('org-a/images/logo/1795860000000_a1b2c3.png', 'org-a')).toBe(true);
});

test('reserves vault and other workspace file paths for their own handlers', () => {
  expect(isGenericAttachmentPath('org-a/docs/doc-file-id.pdf', 'org-a')).toBe(false);
  expect(isGenericAttachmentPath('org-b/images/logo/1795860000000_a1b2c3.png', 'org-a')).toBe(false);
});
