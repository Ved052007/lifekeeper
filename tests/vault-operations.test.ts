import { DocumentType } from '@/types/documents';
import { DocumentUpdateSchema } from '@/lib/documents/update-schema';
import { canAccessDocument } from '@/lib/security/access-policy';

describe('Lifekeeper Document Vault Operations', () => {
  describe('Document Type Classification', () => {
    test('supports all Lifekeeper life administration categories', () => {
      const expectedCategories = [
        'INSURANCE',
        'HEALTH_MEDICAL',
        'LEGAL_ESTATE',
        'TAXES_FINANCE',
        'FAMILY_IDENTITY',
        'PROPERTY_VEHICLE',
        'RECEIPTS_WARRANTIES',
        'EMPLOYMENT_CAREER',
        'OTHER',
      ];

      expectedCategories.forEach((cat) => {
        expect(Object.values(DocumentType)).toContain(cat);
      });
    });

    test('validates update payload with Lifekeeper categories', () => {
      const validPayload = {
        name: 'Auto Insurance Policy 2026.pdf',
        documentType: DocumentType.INSURANCE,
        tags: ['auto', 'policy', 'statefarm'],
        description: 'Comprehensive auto policy with deductible $500',
        folderId: 'folder-123',
        workflowStatus: 'ARCHIVED' as const,
        restore: true,
      };

      const result = DocumentUpdateSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe('Auto Insurance Policy 2026.pdf');
        expect(result.data.documentType).toBe('INSURANCE');
        expect(result.data.tags).toEqual(['auto', 'policy', 'statefarm']);
        expect(result.data.workflowStatus).toBe('ARCHIVED');
        expect(result.data.restore).toBe(true);
      }
    });

    test('rejects invalid document category', () => {
      const invalidPayload = {
        name: 'File.pdf',
        documentType: 'NON_EXISTENT_CATEGORY',
      };

      const result = DocumentUpdateSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);
    });

    test('allows moving document to vault root by setting folderId to null', () => {
      const movePayload = {
        folderId: null,
      };

      const result = DocumentUpdateSchema.safeParse(movePayload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.folderId).toBeNull();
      }
    });
  });

  describe('Security & Tenant Access Control', () => {
    const userA = {
      id: 'user-a',
      organizationId: 'org-a',
      role: 'ADMIN',
    };

    const userB = {
      id: 'user-b',
      organizationId: 'org-b',
      role: 'MEMBER',
    };

    const docOrgA = {
      id: 'doc-1',
      organizationId: 'org-a',
      uploadedById: 'user-a',
      sharing: {},
      deletedAt: null,
    };

    test('allows user to read and write documents within their organization', () => {
      expect(canAccessDocument(userA, docOrgA, 'READ')).toBe(true);
      expect(canAccessDocument(userA, docOrgA, 'WRITE')).toBe(true);
      expect(canAccessDocument(userA, docOrgA, 'DELETE')).toBe(true);
    });

    test('strictly denies user from accessing document belonging to another organization', () => {
      expect(canAccessDocument(userB, docOrgA, 'READ')).toBe(false);
      expect(canAccessDocument(userB, docOrgA, 'WRITE')).toBe(false);
      expect(canAccessDocument(userB, docOrgA, 'DELETE')).toBe(false);
    });
  });

  describe('Pagination & Header Encoding Utilities', () => {
    test('calculates correct pagination skip and totalPages', () => {
      const calculatePagination = (total: number, page: number, limit: number) => ({
        skip: (page - 1) * limit,
        take: limit,
        totalPages: Math.ceil(total / limit),
      });

      const p1 = calculatePagination(55, 1, 20);
      expect(p1.skip).toBe(0);
      expect(p1.take).toBe(20);
      expect(p1.totalPages).toBe(3);

      const p2 = calculatePagination(55, 3, 20);
      expect(p2.skip).toBe(40);
      expect(p2.take).toBe(20);
      expect(p2.totalPages).toBe(3);
    });

    test('generates secure RFC 5987 Content-Disposition header with filename sanitization', () => {
      const createContentDisposition = (filename: string): string => {
        const safeAscii = (filename || 'document').replace(/["\r\n\\]/g, '_');
        const utf8Encoded = encodeURIComponent(filename || 'document');
        return `inline; filename="${safeAscii}"; filename*=UTF-8''${utf8Encoded}`;
      };

      const maliciousName = 'test"filename\r\nwith<bad>chars.pdf';
      const header = createContentDisposition(maliciousName);

      expect(header).not.toContain('\r');
      expect(header).not.toContain('\n');
      expect(header).toContain('inline;');
      expect(header).toContain("filename*=UTF-8''");
      expect(header).toContain('test_filename__with<bad>chars.pdf');
    });
  });
});
