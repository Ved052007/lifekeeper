import { NextRequest } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/db';
import { GET as documentsGet } from '@/app/api/v1/documents/route';
import {
  LIFE_ADMIN_CATEGORIES,
  getCategoryMeta,
  resolveUiCategory,
  resolveUploadCategory,
} from '@/lib/documents/categories';
import {
  defaultDocumentTitle,
  fileIdentityKey,
  runWithConcurrency,
  validateClientUploadFile,
} from '@/lib/documents/batch-upload';

jest.mock('@clerk/nextjs/server', () => ({
  auth: jest.fn(),
}));

jest.mock('@/lib/db', () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    document: { count: jest.fn(), findMany: jest.fn() },
  },
}));

describe('Miscellaneous / Other categories and batch upload helpers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('LIFE_ADMIN_CATEGORIES includes both MISCELLANEOUS and OTHER', () => {
    const ids = LIFE_ADMIN_CATEGORIES.map((c) => c.id);
    expect(ids).toContain('MISCELLANEOUS');
    expect(ids).toContain('OTHER');
  });

  test('resolveUploadCategory maps MISCELLANEOUS onto OTHER with miscellaneous tag without losing user tags', () => {
    expect(resolveUploadCategory('MISCELLANEOUS', ['receipt', '2026'])).toEqual({
      documentType: 'OTHER',
      tags: ['receipt', '2026', 'miscellaneous'],
    });
    expect(resolveUploadCategory('OTHER', ['misc-old', 'miscellaneous'], true)).toEqual({
      documentType: 'OTHER',
      tags: ['misc-old'],
    });
  });

  test('resolveUiCategory and getCategoryMeta distinguish Miscellaneous from Other', () => {
    expect(resolveUiCategory('OTHER', ['miscellaneous'])).toBe('MISCELLANEOUS');
    expect(resolveUiCategory('OTHER', ['general'])).toBe('OTHER');
    expect(getCategoryMeta('OTHER', ['Miscellaneous']).label).toBe('Miscellaneous');
    expect(getCategoryMeta('OTHER', []).label).toBe('Other');
  });

  test('runWithConcurrency bounds parallel uploads and processes every item', async () => {
    let active = 0;
    let peak = 0;
    const seen: number[] = [];

    await runWithConcurrency([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 10));
      seen.push(item);
      active -= 1;
    });

    expect(peak).toBeLessThanOrEqual(3);
    expect(seen.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  test('validateClientUploadFile and helpers handle valid and invalid files cleanly', () => {
    const valid = new File(['hello'], 'car-title.pdf', { type: 'application/pdf', lastModified: 100 });
    const empty = new File([], 'empty.pdf', { type: 'application/pdf' });
    const badExt = new File(['abc'], 'script.exe', { type: 'application/octet-stream' });

    expect(validateClientUploadFile(valid)).toBeNull();
    expect(validateClientUploadFile(empty)).toMatch(/empty/i);
    expect(validateClientUploadFile(badExt)).toMatch(/unsupported format/i);
    expect(defaultDocumentTitle('state.farm.policy.pdf')).toBe('state.farm.policy');
    expect(fileIdentityKey(valid)).toBe('car-title.pdf::5::100');
  });

  test('GET /api/v1/documents translates category=MISCELLANEOUS into OTHER + miscellaneous tag filter', async () => {
    (auth as unknown as jest.Mock).mockResolvedValue({ userId: 'clerk-cat-1' });
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ organizationId: 'org-cat-1' });
    (prisma.document.count as jest.Mock).mockResolvedValue(0);
    (prisma.document.findMany as jest.Mock).mockResolvedValue([]);

    await documentsGet(
      new NextRequest('http://localhost/api/v1/documents?category=MISCELLANEOUS&tag=2026')
    );

    expect(prisma.document.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: 'org-cat-1',
          documentType: 'OTHER',
          tags: { hasEvery: ['miscellaneous', '2026'] },
        }),
      })
    );
  });
});
