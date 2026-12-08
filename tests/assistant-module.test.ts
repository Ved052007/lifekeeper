/**
 * Lifekeeper AI Life Assistant - Acceptance Tests
 *
 * Verifies:
 * 1. Retrieval of relevant information from a real sample document.
 * 2. Accuracy of grounded answers.
 * 3. Generation of clickable source citations linking to documents & records.
 * 4. Multi-tenant isolation: strict blocking of cross-tenant data access.
 * 5. Safe AI tools & two-phase confirmation before mutating records.
 * 6. Protection guardrails against forbidden deletions, payments, or cancellations.
 */

import { prisma } from '@/lib/db';
import {
  executeSearchDocuments,
  executeSearchRecords,
  executeCalculateSubscriptionSpending,
  executeCreateReminder,
  checkForbiddenOperation,
} from '@/lib/ai/assistant/tools';
import { LifeAssistantOrchestrator } from '@/lib/ai/assistant/orchestrator';

jest.mock('@/lib/db', () => ({
  prisma: {
    document: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    personalSubscription: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    personalBill: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    personalWarranty: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    lifeAsset: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    lifeReminder: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    conversation: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  },
}));

const TENANT_A = {
  organizationId: 'org-tenant-alice',
  userId: 'user-alice-1',
};

const TENANT_B = {
  organizationId: 'org-tenant-bob',
  userId: 'user-bob-2',
};

describe('Lifekeeper AI Life Assistant - Acceptance Test Suite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // TEST 1: Real Sample Document Retrieval
  // ===========================================================================
  test('1. Retrieves relevant information from a real sample document in vault', async () => {
    const sampleDoc = {
      id: 'doc-macbook-receipt-001',
      name: 'Apple_MacBook_Pro_Receipt.pdf',
      mimeType: 'application/pdf',
      summary: 'Purchase receipt for Apple MacBook Pro 16-inch M3 Max with AppleCare+ Warranty coverage.',
      extractedText:
        'APPLE STORE OFFICIAL RECEIPT\nOrder Date: November 15, 2025\nItem: Apple MacBook Pro 16" Space Black\nSerial: C02XG001M3\nTotal: $3,499.00 USD\nCoverage: AppleCare+ 3-Year Protection included through November 15, 2028.',
      tags: ['receipt', 'apple', 'laptop', 'hardware'],
      description: 'Official invoice for MacBook Pro with extended warranty.',
      updatedAt: new Date('2025-11-15T10:00:00Z'),
    };

    (prisma.document.findMany as jest.Mock).mockResolvedValue([sampleDoc]);

    const result = await executeSearchDocuments(
      { query: 'laptop receipt apple' },
      TENANT_A
    );

    // Verify Prisma called with caller's organizationId
    expect(prisma.document.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: TENANT_A.organizationId,
          deletedAt: null,
        }),
      })
    );

    // Verify document retrieved and snippet contains relevant text
    expect(result.documents).toHaveLength(1);
    expect(result.documents[0].id).toBe('doc-macbook-receipt-001');
    expect(result.documents[0].name).toBe('Apple_MacBook_Pro_Receipt.pdf');
    expect(result.documents[0].snippet).toContain('AppleCare+');

    // Verify citation produced
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0].url).toBe('/documents/doc-macbook-receipt-001');
    expect(result.citations[0].documentName).toBe('Apple_MacBook_Pro_Receipt.pdf');
  });

  // ===========================================================================
  // TEST 2: Answers Correctly & Links to Correct Source
  // ===========================================================================
  test('2. Answers correctly and generates clickable source citations for document query', async () => {
    const samplePolicyDoc = {
      id: 'doc-insurance-policy-777',
      name: 'StateFarm_Homeowners_Policy_2026.pdf',
      mimeType: 'application/pdf',
      summary: 'Comprehensive homeowners insurance policy covering dwelling up to $500,000 with a $1,000 deductible.',
      extractedText:
        'STATE FARM PREMIER HOMEOWNERS POLICY\nPolicy Number: SF-882910-H\nEffective: January 1, 2026 to January 1, 2027\nDwelling Coverage: $500,000\nPersonal Liability: $300,000\nDeductible: $1,000 per occurrence.',
      tags: ['insurance', 'home', 'policy'],
      description: 'Homeowners insurance declarations page.',
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    };

    (prisma.document.findMany as jest.Mock).mockResolvedValue([samplePolicyDoc]);
    (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.personalBill.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.personalWarranty.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.lifeAsset.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue([]);

    const result = await LifeAssistantOrchestrator.process({
      messages: [{ role: 'user', content: 'Summarize my insurance policy.' }],
      context: TENANT_A,
    });

    // Verify answer contains document information
    expect(result.reply).toContain('StateFarm_Homeowners_Policy_2026.pdf');
    expect(result.reply).toContain('$500,000');

    // Verify source citation points to the real document URL
    const docCitation = result.citations.find(c => c.type === 'document');
    expect(docCitation).toBeDefined();
    expect(docCitation?.url).toBe('/documents/doc-insurance-policy-777');
    expect((docCitation as any).documentName).toBe('StateFarm_Homeowners_Policy_2026.pdf');
  });

  // ===========================================================================
  // TEST 3: Personal Records Understanding & Spending Calculation
  // ===========================================================================
  test('3. Understands subscriptions, normalizes monthly spend, and detects duplicate plans', async () => {
    const mockSubscriptions = [
      {
        id: 'sub-netflix-1',
        organizationId: TENANT_A.organizationId,
        name: 'Netflix Premium 4K',
        provider: 'Netflix',
        price: 22.99,
        currency: 'USD',
        billingFrequency: 'MONTHLY',
        status: 'ACTIVE',
      },
      {
        id: 'sub-netflix-2',
        organizationId: TENANT_A.organizationId,
        name: 'Netflix Standard (Old)',
        provider: 'Netflix',
        price: 15.49,
        currency: 'USD',
        billingFrequency: 'MONTHLY',
        status: 'ACTIVE',
      },
      {
        id: 'sub-amazon-prime',
        organizationId: TENANT_A.organizationId,
        name: 'Amazon Prime Annual',
        provider: 'Amazon',
        price: 139.0,
        currency: 'USD',
        billingFrequency: 'ANNUAL',
        status: 'ACTIVE',
      },
    ];

    (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue(mockSubscriptions);

    const result = await executeCalculateSubscriptionSpending({}, TENANT_A);

    // Monthly equivalent: 22.99 + 15.49 + (139 / 12 = 11.583) = 50.06
    expect(result.totalMonthlySpend).toBeCloseTo(50.06, 1);
    expect(result.activeCount).toBe(3);

    // Duplicate detection flags the two Netflix subscriptions
    expect(result.duplicateWarnings.length).toBeGreaterThanOrEqual(1);
    expect(result.duplicateWarnings[0].provider).toBe('Netflix');
    expect(result.duplicateWarnings[0].reason).toContain('active subscriptions for "Netflix"');

    // Each active subscription is cited with direct record link
    expect(result.citations).toHaveLength(3);
    expect(result.citations[0].url).toBe('/records?type=subscription&id=sub-netflix-1');
  });

  // ===========================================================================
  // TEST 4: Strict Multi-Tenant Isolation
  // ===========================================================================
  test('4. Strict multi-tenant boundary: cannot access another user or organization data', async () => {
    // When Alice queries documents, Bob's documents must never be returned
    (prisma.document.findMany as jest.Mock).mockImplementation((args: any) => {
      if (args.where.organizationId === TENANT_A.organizationId) {
        return Promise.resolve([]); // Alice has no documents
      }
      if (args.where.organizationId === TENANT_B.organizationId) {
        return Promise.resolve([
          {
            id: 'doc-bob-private-tax-return',
            name: 'Bob_Secret_Tax_Return_2025.pdf',
            mimeType: 'application/pdf',
            summary: 'Confidential tax return for Bob.',
            extractedText: 'Bob Income: $250,000 USD. SSN: 000-11-2222',
            tags: ['taxes'],
            description: 'Private tax document',
            updatedAt: new Date(),
          },
        ]);
      }
      return Promise.resolve([]);
    });

    const searchResult = await executeSearchDocuments(
      { query: 'tax return income' },
      TENANT_A // Alice querying
    );

    // Alice gets 0 documents; Bob's sensitive tax return is never leaked!
    expect(searchResult.documents).toHaveLength(0);
    expect(searchResult.citations).toHaveLength(0);

    // Verify database call strictly isolated by Alice's organizationId
    expect(prisma.document.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: TENANT_A.organizationId,
        }),
      })
    );
  });

  // ===========================================================================
  // TEST 5: Safe AI Tools & Two-Phase Confirmation Gate
  // ===========================================================================
  test('5. Requires explicit user confirmation before creating reminders or modifying records', async () => {
    // Attempt 1: Without explicit confirmation flag
    const unconfirmedCall = await executeCreateReminder(
      {
        title: 'Renew Passport',
        dueDate: '2027-04-15T09:00:00Z',
        category: 'LEGAL',
        priority: 'HIGH',
        confirmed: false, // NOT confirmed
      },
      TENANT_A
    );

    // Must return REQUIRES_CONFIRMATION and not touch the database
    expect(unconfirmedCall.status).toBe('REQUIRES_CONFIRMATION');
    expect(unconfirmedCall.confirmation).toBeDefined();
    expect(unconfirmedCall.confirmation?.title).toContain('Renew Passport');
    expect(prisma.lifeReminder.create).not.toHaveBeenCalled();

    // Attempt 2: With explicit user confirmation
    const mockCreatedReminder = {
      id: 'rem-passport-101',
      organizationId: TENANT_A.organizationId,
      userId: TENANT_A.userId,
      title: 'Renew Passport',
      dueDate: new Date('2027-04-15T09:00:00Z'),
      reminderDate: new Date('2027-04-08T09:00:00Z'),
      reminderLeadDays: 7,
      category: 'LEGAL',
      priority: 'HIGH',
      status: 'UPCOMING',
    };
    (prisma.lifeReminder.create as jest.Mock).mockResolvedValue(mockCreatedReminder);

    const confirmedCall = await executeCreateReminder(
      {
        title: 'Renew Passport',
        dueDate: '2027-04-15T09:00:00Z',
        category: 'LEGAL',
        priority: 'HIGH',
        confirmed: true, // EXPLICIT CONFIRMATION
      },
      TENANT_A
    );

    expect(confirmedCall.status).toBe('COMPLETED');
    expect(prisma.lifeReminder.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: TENANT_A.organizationId,
          title: 'Renew Passport',
        }),
      })
    );
    expect(confirmedCall.citation?.url).toBe('/reminders?id=rem-passport-101');
  });

  // ===========================================================================
  // TEST 6: Prohibited Actions Guardrail
  // ===========================================================================
  test('6. Strictly prevents deletion of records/documents, paying bills, or cancelling subscriptions', () => {
    // Deletion attempt
    const delCheck = checkForbiddenOperation('Please delete all documents related to my car');
    expect(delCheck.isForbidden).toBe(true);
    expect(delCheck.reason).toContain('cannot delete documents or records');

    // Payment attempt
    const payCheck = checkForbiddenOperation('Make a payment of $120 for my electric bill');
    expect(payCheck.isForbidden).toBe(true);
    expect(payCheck.reason).toContain('cannot initiate or authorize financial payments');

    // Subscription cancellation attempt
    const cancelCheck = checkForbiddenOperation('Cancel my subscription to Netflix immediately');
    expect(cancelCheck.isForbidden).toBe(true);
    expect(cancelCheck.reason).toContain('cannot contact third-party providers to cancel subscriptions');
  });

  // ===========================================================================
  // TEST 7: Warranty Expiration & Asset Grounding
  // ===========================================================================
  test('7. Retrieves laptop asset & linked warranty with correct expiration date', async () => {
    const mockWarranties = [
      {
        id: 'war-dell-xps',
        product: 'Dell XPS 15 9530',
        manufacturer: 'Dell',
        purchaseDate: new Date('2024-05-10T00:00:00Z'),
        warrantyDuration: '3 Years ProSupport',
        expirationDate: new Date('2027-05-10T00:00:00Z'),
        receiptDocument: {
          id: 'doc-dell-receipt',
          name: 'Dell_XPS_Receipt.pdf',
        },
      },
    ];

    (prisma.personalWarranty.findMany as jest.Mock).mockResolvedValue(mockWarranties);

    const result = await executeSearchRecords(
      { type: 'warranty', query: 'laptop' },
      TENANT_A
    );

    expect(result.records).toHaveLength(1);
    expect(result.records[0].title).toBe('Dell XPS 15 9530 Warranty');
    expect(result.records[0].subtitle).toContain('Expires');
    expect(result.records[0].details.expirationDate).toContain('2027-05-10');
    expect(result.records[0].details.receiptDocument.name).toBe('Dell_XPS_Receipt.pdf');
    expect(result.citations[0].url).toBe('/records?type=warranty&id=war-dell-xps');
  });
});
