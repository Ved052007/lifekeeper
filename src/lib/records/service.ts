import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { nextReminderVersion } from '@/lib/reminders/types';
import { jsonObject } from '@/lib/documents/processing-state';
import {
  computeReminderDate,
  computeWarrantyExpiration,
  type CreateAssetSchema,
  type CreateBillSchema,
  type CreateImportantDateSchema,
  type CreateSubscriptionSchema,
  type CreateWarrantySchema,
  type UpdateAssetSchema,
  type UpdateBillSchema,
  type UpdateImportantDateSchema,
  type UpdateSubscriptionSchema,
  type UpdateWarrantySchema,
} from './schemas';
import type { z } from 'zod';

const DOCUMENT_SUMMARY_SELECT = {
  id: true,
  name: true,
  mimeType: true,
  documentType: true,
  size: true,
  createdAt: true,
} as const;

export class InvalidRecordLinkError extends Error {}

export type RecordCreateOptions = {
  verifiedDocumentIds?: string[];
  verifiedRecordIds?: {
    assetId?: string | null;
    subscriptionId?: string | null;
    billId?: string | null;
    warrantyId?: string | null;
  };
};

/**
 * Verify that all document IDs belong to the caller's organization and are not deleted.
 */
export async function verifyTenantDocuments(
  organizationId: string,
  documentIds: string[],
  db: Prisma.TransactionClient = prisma,
  preverifiedIds: string[] = []
): Promise<string[]> {
  const uniqueIds = Array.from(new Set(documentIds.filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  const preverifiedSet = new Set(preverifiedIds);
  const toVerify = uniqueIds.filter((id) => !preverifiedSet.has(id));
  if (toVerify.length === 0) return uniqueIds;

  const found = await db.document.findMany({
    where: {
      id: { in: toVerify },
      organizationId,
      deletedAt: null,
      workflowStatus: { not: 'ARCHIVED' },
    },
    select: { id: true },
  });

  if (found.length !== toVerify.length) {
    throw new InvalidRecordLinkError('One or more linked documents were not found in your vault');
  }
  return uniqueIds;
}

/**
 * Verify optional single related record ownership inside the organization.
 */
async function verifyTenantOptionalDoc(
  organizationId: string,
  docId?: string | null,
  db: Prisma.TransactionClient = prisma,
  preverifiedDocIds?: string[]
): Promise<string | null> {
  if (!docId) return null;
  if (preverifiedDocIds?.includes(docId)) return docId;
  const ids = await verifyTenantDocuments(organizationId, [docId], db);
  return ids[0] ?? null;
}

async function verifyTenantOptionalWarranty(
  organizationId: string,
  warrantyId?: string | null,
  db: Prisma.TransactionClient = prisma,
  preverifiedWarrantyId?: string | null
): Promise<string | null> {
  if (!warrantyId) return null;
  if (preverifiedWarrantyId && warrantyId === preverifiedWarrantyId) return warrantyId;
  const found = await db.personalWarranty.findFirst({
    where: { id: warrantyId, organizationId },
    select: { id: true },
  });
  if (!found) throw new InvalidRecordLinkError('Linked warranty record not found in your workspace');
  return found.id;
}

async function verifyTenantOptionalAsset(
  organizationId: string,
  assetId?: string | null,
  db: Prisma.TransactionClient = prisma,
  preverifiedAssetId?: string | null
): Promise<string | null> {
  if (!assetId) return null;
  if (preverifiedAssetId && assetId === preverifiedAssetId) return assetId;
  const found = await db.lifeAsset.findFirst({
    where: { id: assetId, organizationId },
    select: { id: true },
  });
  if (!found) throw new InvalidRecordLinkError('Linked asset record not found in your workspace');
  return found.id;
}

async function verifyTenantOptionalSubscription(
  organizationId: string,
  subscriptionId?: string | null,
  db: Prisma.TransactionClient = prisma,
  preverifiedSubscriptionId?: string | null
): Promise<string | null> {
  if (!subscriptionId) return null;
  if (preverifiedSubscriptionId && subscriptionId === preverifiedSubscriptionId) return subscriptionId;
  const found = await db.personalSubscription.findFirst({
    where: { id: subscriptionId, organizationId },
    select: { id: true },
  });
  if (!found) throw new InvalidRecordLinkError('Linked subscription record not found in your workspace');
  return found.id;
}

async function verifyTenantOptionalBill(
  organizationId: string,
  billId?: string | null,
  db: Prisma.TransactionClient = prisma,
  preverifiedBillId?: string | null
): Promise<string | null> {
  if (!billId) return null;
  if (preverifiedBillId && billId === preverifiedBillId) return billId;
  const found = await db.personalBill.findFirst({
    where: { id: billId, organizationId },
    select: { id: true },
  });
  if (!found) throw new InvalidRecordLinkError('Linked bill record not found in your workspace');
  return found.id;
}

// =============================================================================
// A. SUBSCRIPTIONS CRUD
// =============================================================================
export async function listSubscriptions(
  organizationId: string,
  params: {
    search?: string;
    status?: string;
    billingFrequency?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page: number;
    limit: number;
    skip: number;
  }
) {
  const where: any = { organizationId };
  if (params.search) {
    where.OR = [
      { name: { contains: params.search, mode: 'insensitive' } },
      { provider: { contains: params.search, mode: 'insensitive' } },
      { notes: { contains: params.search, mode: 'insensitive' } },
    ];
  }
  if (params.status && params.status !== 'ALL') {
    where.status = params.status;
  }
  if (params.billingFrequency && params.billingFrequency !== 'ALL') {
    where.billingFrequency = params.billingFrequency;
  }

  const allowedSort = new Set(['name', 'provider', 'price', 'nextPaymentDate', 'startDate', 'status', 'createdAt']);
  const sortField = params.sortBy && allowedSort.has(params.sortBy) ? params.sortBy : 'nextPaymentDate';
  const orderBy: any = { [sortField]: params.sortOrder || 'asc' };

  const [items, total] = await Promise.all([
    prisma.personalSubscription.findMany({
      where,
      orderBy,
      skip: params.skip,
      take: params.limit,
      include: {
        documents: { select: DOCUMENT_SUMMARY_SELECT },
        importantDates: {
          select: { id: true, title: true, dueDate: true, status: true },
          orderBy: { dueDate: 'asc' },
          take: 5,
        },
      },
    }),
    prisma.personalSubscription.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

export async function createSubscription(
  organizationId: string,
  userId: string,
  data: z.infer<typeof CreateSubscriptionSchema>,
  db: Prisma.TransactionClient = prisma,
  options?: RecordCreateOptions
) {
  const validDocIds = await verifyTenantDocuments(
    organizationId,
    data.documentIds || [],
    db,
    options?.verifiedDocumentIds
  );
  return db.personalSubscription.create({
    data: {
      organizationId,
      userId,
      name: data.name,
      provider: data.provider,
      price: data.price,
      currency: data.currency,
      billingFrequency: data.billingFrequency,
      nextPaymentDate: data.nextPaymentDate ?? null,
      startDate: data.startDate ?? null,
      status: data.status,
      notes: data.notes ?? null,
      ...(validDocIds.length > 0
        ? { documents: { connect: validDocIds.map((id) => ({ id })) } }
        : {}),
    },
    include: {
      documents: { select: DOCUMENT_SUMMARY_SELECT },
      importantDates: { select: { id: true, title: true, dueDate: true, status: true } },
    },
  });
}

type RecordUpdateOptions = { db?: Prisma.TransactionClient; expectedUpdatedAt?: Date };

function recordUpdateWhere(organizationId: string, id: string, expectedUpdatedAt?: Date) {
  return { id, organizationId, updatedAt: expectedUpdatedAt };
}

export async function updateSubscription(
  organizationId: string,
  id: string,
  data: z.infer<typeof UpdateSubscriptionSchema>,
  { db = prisma, expectedUpdatedAt }: RecordUpdateOptions = {}
) {
  const where = recordUpdateWhere(organizationId, id, expectedUpdatedAt);
  const existing = await db.personalSubscription.findFirst({
    where,
    select: { id: true },
  });
  if (!existing) return null;

  let docsRelation: any = undefined;
  if (data.documentIds !== undefined) {
    const validDocIds = await verifyTenantDocuments(organizationId, data.documentIds, db);
    docsRelation = { set: validDocIds.map((docId) => ({ id: docId })) };
  }

  return db.personalSubscription.update({
    where,
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.provider !== undefined ? { provider: data.provider } : {}),
      ...(data.price !== undefined ? { price: data.price } : {}),
      ...(data.currency !== undefined ? { currency: data.currency } : {}),
      ...(data.billingFrequency !== undefined ? { billingFrequency: data.billingFrequency } : {}),
      ...(data.nextPaymentDate !== undefined ? { nextPaymentDate: data.nextPaymentDate } : {}),
      ...(data.startDate !== undefined ? { startDate: data.startDate } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...(docsRelation ? { documents: docsRelation } : {}),
    },
    include: {
      documents: { select: DOCUMENT_SUMMARY_SELECT },
      importantDates: { select: { id: true, title: true, dueDate: true, status: true } },
    },
  });
}

export async function deleteSubscription(organizationId: string, id: string): Promise<boolean> {
  const existing = await prisma.personalSubscription.findFirst({
    where: { id, organizationId },
    select: { id: true },
  });
  if (!existing) return false;
  await prisma.personalSubscription.delete({ where: { id } });
  return true;
}

// =============================================================================
// B. BILLS CRUD
// =============================================================================
export async function listBills(
  organizationId: string,
  params: {
    search?: string;
    paymentStatus?: string;
    billingFrequency?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page: number;
    limit: number;
    skip: number;
  }
) {
  const where: any = { organizationId };
  if (params.search) {
    where.OR = [
      { provider: { contains: params.search, mode: 'insensitive' } },
      { notes: { contains: params.search, mode: 'insensitive' } },
    ];
  }
  if (params.paymentStatus && params.paymentStatus !== 'ALL') {
    where.paymentStatus = params.paymentStatus;
  }
  if (params.billingFrequency && params.billingFrequency !== 'ALL') {
    where.billingFrequency = params.billingFrequency;
  }

  const allowedSort = new Set(['provider', 'amount', 'dueDate', 'paymentStatus', 'billingFrequency', 'createdAt']);
  const sortField = params.sortBy && allowedSort.has(params.sortBy) ? params.sortBy : 'dueDate';
  const orderBy: any = { [sortField]: params.sortOrder || 'asc' };

  const [items, total] = await Promise.all([
    prisma.personalBill.findMany({
      where,
      orderBy,
      skip: params.skip,
      take: params.limit,
      include: {
        documents: { select: DOCUMENT_SUMMARY_SELECT },
        importantDates: {
          select: { id: true, title: true, dueDate: true, status: true },
          orderBy: { dueDate: 'asc' },
          take: 5,
        },
      },
    }),
    prisma.personalBill.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

export async function createBill(
  organizationId: string,
  userId: string,
  data: z.infer<typeof CreateBillSchema>,
  db: Prisma.TransactionClient = prisma,
  options?: RecordCreateOptions
) {
  const validDocIds = await verifyTenantDocuments(
    organizationId,
    data.documentIds || [],
    db,
    options?.verifiedDocumentIds
  );
  return db.personalBill.create({
    data: {
      organizationId,
      userId,
      provider: data.provider,
      amount: data.amount,
      currency: data.currency,
      dueDate: data.dueDate,
      billingFrequency: data.billingFrequency,
      paymentStatus: data.paymentStatus,
      paidAt: data.paymentStatus === 'PAID' ? data.paidAt ?? new Date() : data.paidAt ?? null,
      notes: data.notes ?? null,
      ...(validDocIds.length > 0
        ? { documents: { connect: validDocIds.map((id) => ({ id })) } }
        : {}),
    },
    include: {
      documents: { select: DOCUMENT_SUMMARY_SELECT },
      importantDates: { select: { id: true, title: true, dueDate: true, status: true } },
    },
  });
}

export async function updateBill(
  organizationId: string,
  id: string,
  data: z.infer<typeof UpdateBillSchema>,
  { db = prisma, expectedUpdatedAt }: RecordUpdateOptions = {}
) {
  const where = recordUpdateWhere(organizationId, id, expectedUpdatedAt);
  const existing = await db.personalBill.findFirst({
    where,
    select: { id: true, paidAt: true },
  });
  if (!existing) return null;

  let docsRelation: any = undefined;
  if (data.documentIds !== undefined) {
    const validDocIds = await verifyTenantDocuments(organizationId, data.documentIds, db);
    docsRelation = { set: validDocIds.map((docId) => ({ id: docId })) };
  }

  let nextPaidAt = data.paidAt;
  if (data.paymentStatus === 'PAID' && nextPaidAt === undefined) {
    nextPaidAt = existing.paidAt ?? new Date();
  } else if (data.paymentStatus && data.paymentStatus !== 'PAID' && nextPaidAt === undefined) {
    nextPaidAt = null;
  }

  return db.personalBill.update({
    where,
    data: {
      ...(data.provider !== undefined ? { provider: data.provider } : {}),
      ...(data.amount !== undefined ? { amount: data.amount } : {}),
      ...(data.currency !== undefined ? { currency: data.currency } : {}),
      ...(data.dueDate !== undefined && data.dueDate !== null ? { dueDate: data.dueDate } : {}),
      ...(data.billingFrequency !== undefined ? { billingFrequency: data.billingFrequency } : {}),
      ...(data.paymentStatus !== undefined ? { paymentStatus: data.paymentStatus } : {}),
      ...(nextPaidAt !== undefined ? { paidAt: nextPaidAt } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...(docsRelation ? { documents: docsRelation } : {}),
    },
    include: {
      documents: { select: DOCUMENT_SUMMARY_SELECT },
      importantDates: { select: { id: true, title: true, dueDate: true, status: true } },
    },
  });
}

export async function deleteBill(organizationId: string, id: string): Promise<boolean> {
  const existing = await prisma.personalBill.findFirst({
    where: { id, organizationId },
    select: { id: true },
  });
  if (!existing) return false;
  await prisma.personalBill.delete({ where: { id } });
  return true;
}

// =============================================================================
// C. WARRANTIES CRUD
// =============================================================================
export async function listWarranties(
  organizationId: string,
  params: {
    search?: string;
    expiryStatus?: string; // ALL | ACTIVE | EXPIRING_SOON | EXPIRED
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page: number;
    limit: number;
    skip: number;
  }
) {
  const where: any = { organizationId };
  if (params.search) {
    where.OR = [
      { product: { contains: params.search, mode: 'insensitive' } },
      { manufacturer: { contains: params.search, mode: 'insensitive' } },
      { notes: { contains: params.search, mode: 'insensitive' } },
    ];
  }

  const now = new Date();
  const in60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  if (params.expiryStatus === 'EXPIRED') {
    where.expirationDate = { lt: now };
  } else if (params.expiryStatus === 'EXPIRING_SOON') {
    where.expirationDate = { gte: now, lte: in60Days };
  } else if (params.expiryStatus === 'ACTIVE') {
    where.OR = [
      ...(where.OR ? [{ AND: [{ OR: where.OR }, { expirationDate: { gte: now } }] }] : []),
    ];
    if (!params.search) {
      delete where.OR;
      where.expirationDate = { gte: now };
    } else {
      where.AND = [{ OR: where.OR }, { expirationDate: { gte: now } }];
      delete where.OR;
    }
  }

  const allowedSort = new Set(['product', 'manufacturer', 'purchaseDate', 'expirationDate', 'createdAt']);
  const sortField = params.sortBy && allowedSort.has(params.sortBy) ? params.sortBy : 'expirationDate';
  const orderBy: any = { [sortField]: params.sortOrder || 'asc' };

  const [items, total] = await Promise.all([
    prisma.personalWarranty.findMany({
      where,
      orderBy,
      skip: params.skip,
      take: params.limit,
      include: {
        receiptDocument: { select: DOCUMENT_SUMMARY_SELECT },
        assets: { select: { id: true, name: true, category: true, purchaseDate: true } },
        importantDates: {
          select: { id: true, title: true, dueDate: true, status: true },
          orderBy: { dueDate: 'asc' },
          take: 5,
        },
      },
    }),
    prisma.personalWarranty.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

export async function createWarranty(
  organizationId: string,
  userId: string,
  data: z.infer<typeof CreateWarrantySchema>,
  db: Prisma.TransactionClient = prisma,
  options?: RecordCreateOptions
) {
  const receiptDocumentId = await verifyTenantOptionalDoc(
    organizationId,
    data.receiptDocumentId,
    db,
    options?.verifiedDocumentIds
  );
  const resolvedExpiry =
    data.expirationDate ?? computeWarrantyExpiration(data.purchaseDate, data.warrantyDuration);

  return db.personalWarranty.create({
    data: {
      organizationId,
      userId,
      product: data.product,
      manufacturer: data.manufacturer ?? null,
      purchaseDate: data.purchaseDate ?? null,
      warrantyDuration: data.warrantyDuration ?? null,
      expirationDate: resolvedExpiry,
      receiptDocumentId,
      notes: data.notes ?? null,
    },
    include: {
      receiptDocument: { select: DOCUMENT_SUMMARY_SELECT },
      assets: { select: { id: true, name: true, category: true, purchaseDate: true } },
      importantDates: { select: { id: true, title: true, dueDate: true, status: true } },
    },
  });
}

export async function updateWarranty(
  organizationId: string,
  id: string,
  data: z.infer<typeof UpdateWarrantySchema>,
  { db = prisma, expectedUpdatedAt }: RecordUpdateOptions = {}
) {
  const where = recordUpdateWhere(organizationId, id, expectedUpdatedAt);
  const existing = await db.personalWarranty.findFirst({
    where,
    select: { id: true },
  });
  if (!existing) return null;

  const receiptDocumentId =
    data.receiptDocumentId !== undefined
      ? await verifyTenantOptionalDoc(organizationId, data.receiptDocumentId, db)
      : undefined;

  return db.personalWarranty.update({
    where,
    data: {
      ...(data.product !== undefined ? { product: data.product } : {}),
      ...(data.manufacturer !== undefined ? { manufacturer: data.manufacturer } : {}),
      ...(data.purchaseDate !== undefined ? { purchaseDate: data.purchaseDate } : {}),
      ...(data.warrantyDuration !== undefined ? { warrantyDuration: data.warrantyDuration } : {}),
      ...(data.expirationDate !== undefined ? { expirationDate: data.expirationDate } : {}),
      ...(receiptDocumentId !== undefined ? { receiptDocumentId } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
    },
    include: {
      receiptDocument: { select: DOCUMENT_SUMMARY_SELECT },
      assets: { select: { id: true, name: true, category: true, purchaseDate: true } },
      importantDates: { select: { id: true, title: true, dueDate: true, status: true } },
    },
  });
}

export async function deleteWarranty(organizationId: string, id: string): Promise<boolean> {
  const existing = await prisma.personalWarranty.findFirst({
    where: { id, organizationId },
    select: { id: true },
  });
  if (!existing) return false;
  await prisma.personalWarranty.delete({ where: { id } });
  return true;
}

// =============================================================================
// D. ASSETS CRUD (LifeAsset)
// =============================================================================
export async function listAssets(
  organizationId: string,
  params: {
    search?: string;
    category?: string;
    hasWarranty?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page: number;
    limit: number;
    skip: number;
  }
) {
  const where: any = { organizationId };
  if (params.search) {
    where.OR = [
      { name: { contains: params.search, mode: 'insensitive' } },
      { identifier: { contains: params.search, mode: 'insensitive' } },
      { notes: { contains: params.search, mode: 'insensitive' } },
      { description: { contains: params.search, mode: 'insensitive' } },
    ];
  }
  if (params.category && params.category !== 'ALL') {
    where.category = params.category;
  }
  if (params.hasWarranty === 'true') {
    where.warrantyId = { not: null };
  } else if (params.hasWarranty === 'false') {
    where.warrantyId = null;
  }

  const allowedSort = new Set(['name', 'category', 'purchaseDate', 'purchasePrice', 'estimatedValue', 'createdAt']);
  const sortField = params.sortBy && allowedSort.has(params.sortBy) ? params.sortBy : 'createdAt';
  const orderBy: any = { [sortField]: params.sortOrder || 'desc' };

  const [items, total] = await Promise.all([
    prisma.lifeAsset.findMany({
      where,
      orderBy,
      skip: params.skip,
      take: params.limit,
      include: {
        receiptDocument: { select: DOCUMENT_SUMMARY_SELECT },
        warranty: {
          select: {
            id: true,
            product: true,
            manufacturer: true,
            warrantyDuration: true,
            expirationDate: true,
            receiptDocumentId: true,
          },
        },
        documents: { select: DOCUMENT_SUMMARY_SELECT, take: 5 },
        reminders: {
          select: { id: true, title: true, dueDate: true, status: true },
          orderBy: { dueDate: 'asc' },
          take: 5,
        },
      },
    }),
    prisma.lifeAsset.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

export async function createAsset(
  organizationId: string,
  userId: string,
  data: z.infer<typeof CreateAssetSchema>,
  db: Prisma.TransactionClient = prisma,
  options?: RecordCreateOptions
) {
  const receiptDocumentId = await verifyTenantOptionalDoc(
    organizationId,
    data.receiptDocumentId,
    db,
    options?.verifiedDocumentIds
  );
  const warrantyId = await verifyTenantOptionalWarranty(
    organizationId,
    data.warrantyId,
    db,
    options?.verifiedRecordIds?.warrantyId
  );

  return db.lifeAsset.create({
    data: {
      organizationId,
      userId,
      name: data.name,
      category: data.category,
      description: data.description ?? null,
      identifier: data.identifier ?? null,
      purchaseDate: data.purchaseDate ?? null,
      purchasePrice: data.purchasePrice ?? null,
      estimatedValue: data.estimatedValue ?? data.purchasePrice ?? null,
      currency: data.currency,
      warrantyId,
      receiptDocumentId,
      notes: data.notes ?? null,
    },
    include: {
      receiptDocument: { select: DOCUMENT_SUMMARY_SELECT },
      warranty: {
        select: {
          id: true,
          product: true,
          manufacturer: true,
          warrantyDuration: true,
          expirationDate: true,
          receiptDocumentId: true,
        },
      },
      documents: { select: DOCUMENT_SUMMARY_SELECT, take: 5 },
      reminders: { select: { id: true, title: true, dueDate: true, status: true } },
    },
  });
}

export async function updateAsset(
  organizationId: string,
  id: string,
  data: z.infer<typeof UpdateAssetSchema>,
  { db = prisma, expectedUpdatedAt }: RecordUpdateOptions = {}
) {
  const where = recordUpdateWhere(organizationId, id, expectedUpdatedAt);
  const existing = await db.lifeAsset.findFirst({
    where,
    select: { id: true },
  });
  if (!existing) return null;

  const receiptDocumentId =
    data.receiptDocumentId !== undefined
      ? await verifyTenantOptionalDoc(organizationId, data.receiptDocumentId, db)
      : undefined;
  const warrantyId =
    data.warrantyId !== undefined
      ? await verifyTenantOptionalWarranty(organizationId, data.warrantyId, db)
      : undefined;

  return db.lifeAsset.update({
    where,
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.identifier !== undefined ? { identifier: data.identifier } : {}),
      ...(data.purchaseDate !== undefined ? { purchaseDate: data.purchaseDate } : {}),
      ...(data.purchasePrice !== undefined ? { purchasePrice: data.purchasePrice } : {}),
      ...(data.estimatedValue !== undefined ? { estimatedValue: data.estimatedValue } : {}),
      ...(data.currency !== undefined ? { currency: data.currency } : {}),
      ...(warrantyId !== undefined ? { warrantyId } : {}),
      ...(receiptDocumentId !== undefined ? { receiptDocumentId } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
    },
    include: {
      receiptDocument: { select: DOCUMENT_SUMMARY_SELECT },
      warranty: {
        select: {
          id: true,
          product: true,
          manufacturer: true,
          warrantyDuration: true,
          expirationDate: true,
          receiptDocumentId: true,
        },
      },
      documents: { select: DOCUMENT_SUMMARY_SELECT, take: 5 },
      reminders: { select: { id: true, title: true, dueDate: true, status: true } },
    },
  });
}

export async function deleteAsset(organizationId: string, id: string): Promise<boolean> {
  const existing = await prisma.lifeAsset.findFirst({
    where: { id, organizationId },
    select: { id: true },
  });
  if (!existing) return false;
  await prisma.lifeAsset.delete({ where: { id } });
  return true;
}

// =============================================================================
// E. IMPORTANT DATES CRUD (LifeReminder)
// =============================================================================
export async function listImportantDates(
  organizationId: string,
  params: {
    search?: string;
    status?: string;
    priority?: string;
    category?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page: number;
    limit: number;
    skip: number;
  }
) {
  const where: any = { organizationId };
  if (params.search) {
    where.OR = [
      { title: { contains: params.search, mode: 'insensitive' } },
      { description: { contains: params.search, mode: 'insensitive' } },
    ];
  }
  if (params.status && params.status !== 'ALL') {
    if (params.status === 'ACTIVE') {
      where.status = { in: ['UPCOMING', 'DUE_SOON', 'OVERDUE'] };
    } else {
      where.status = params.status;
    }
  }
  if (params.priority && params.priority !== 'ALL') {
    where.priority = params.priority;
  }
  if (params.category && params.category !== 'ALL') {
    where.category = params.category;
  }

  const allowedSort = new Set(['title', 'dueDate', 'priority', 'status', 'category', 'createdAt']);
  const sortField = params.sortBy && allowedSort.has(params.sortBy) ? params.sortBy : 'dueDate';
  const orderBy: any = { [sortField]: params.sortOrder || 'asc' };

  const [items, total] = await Promise.all([
    prisma.lifeReminder.findMany({
      where,
      orderBy,
      skip: params.skip,
      take: params.limit,
      include: {
        document: { select: DOCUMENT_SUMMARY_SELECT },
        asset: { select: { id: true, name: true, category: true } },
        subscription: { select: { id: true, name: true, provider: true } },
        bill: { select: { id: true, provider: true, amount: true, currency: true } },
        warranty: { select: { id: true, product: true, expirationDate: true } },
      },
    }),
    prisma.lifeReminder.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

type ReminderLinks = Pick<z.infer<typeof UpdateImportantDateSchema>,
  'documentId' | 'assetId' | 'subscriptionId' | 'billId' | 'warrantyId'>;

/** Only supplied links are checked. Omitted fields stay untouched on partial updates. */
export async function verifyReminderLinks(organizationId: string, data: ReminderLinks) {
  await Promise.all([
    verifyTenantOptionalDoc(organizationId, data.documentId),
    verifyTenantOptionalAsset(organizationId, data.assetId),
    verifyTenantOptionalSubscription(organizationId, data.subscriptionId),
    verifyTenantOptionalBill(organizationId, data.billId),
    verifyTenantOptionalWarranty(organizationId, data.warrantyId),
  ]);
}

export async function createImportantDate(
  organizationId: string,
  userId: string,
  data: z.infer<typeof CreateImportantDateSchema>,
  db: Prisma.TransactionClient = prisma,
  id?: string,
  options?: RecordCreateOptions & { deadlineKind?: 'due_date' | 'renewal_date' | 'expiration_date' }
) {
  const verifiedDocs = options?.verifiedDocumentIds;
  const verifiedRecs = options?.verifiedRecordIds;
  let documentId: string | null;
  let assetId: string | null;
  let subscriptionId: string | null;
  let billId: string | null;
  let warrantyId: string | null;

  if (db !== prisma) {
    documentId = await verifyTenantOptionalDoc(organizationId, data.documentId, db, verifiedDocs);
    assetId = await verifyTenantOptionalAsset(organizationId, data.assetId, db, verifiedRecs?.assetId);
    subscriptionId = await verifyTenantOptionalSubscription(organizationId, data.subscriptionId, db, verifiedRecs?.subscriptionId);
    billId = await verifyTenantOptionalBill(organizationId, data.billId, db, verifiedRecs?.billId);
    warrantyId = await verifyTenantOptionalWarranty(organizationId, data.warrantyId, db, verifiedRecs?.warrantyId);
  } else {
    [documentId, assetId, subscriptionId, billId, warrantyId] = await Promise.all([
      verifyTenantOptionalDoc(organizationId, data.documentId, db, verifiedDocs),
      verifyTenantOptionalAsset(organizationId, data.assetId, db, verifiedRecs?.assetId),
      verifyTenantOptionalSubscription(organizationId, data.subscriptionId, db, verifiedRecs?.subscriptionId),
      verifyTenantOptionalBill(organizationId, data.billId, db, verifiedRecs?.billId),
      verifyTenantOptionalWarranty(organizationId, data.warrantyId, db, verifiedRecs?.warrantyId),
    ]);
  }

  const reminderDate = computeReminderDate(data.dueDate, data.reminderLeadDays ?? 7);

  return db.lifeReminder.create({
    data: {
      ...(id ? { id } : {}),
      ...(options?.deadlineKind ? { extractedMetadata: { deadlineKind: options.deadlineKind } } : {}),
      organizationId,
      userId,
      title: data.title,
      description: data.description ?? null,
      category: data.category,
      dueDate: data.dueDate,
      reminderDate,
      reminderLeadDays: data.reminderLeadDays ?? 7,
      reminderChannels: data.reminderChannels ?? { inApp: true, email: false },
      status: data.status,
      priority: data.priority,
      isRecurring: data.isRecurring ?? false,
      recurrenceRule: data.isRecurring ? data.recurrenceRule ?? 'ANNUAL' : null,
      documentId,
      assetId,
      subscriptionId,
      billId,
      warrantyId,
    },
    include: {
      document: { select: DOCUMENT_SUMMARY_SELECT },
      asset: { select: { id: true, name: true, category: true } },
      subscription: { select: { id: true, name: true, provider: true } },
      bill: { select: { id: true, provider: true, amount: true, currency: true } },
      warranty: { select: { id: true, product: true, expirationDate: true } },
    },
  });
}

export async function updateImportantDate(
  organizationId: string,
  id: string,
  data: z.infer<typeof UpdateImportantDateSchema>,
  { db = prisma, expectedUpdatedAt }: RecordUpdateOptions = {}
) {
  const where = recordUpdateWhere(organizationId, id, expectedUpdatedAt);
  const existing = await db.lifeReminder.findFirst({
    where,
    select: { id: true, dueDate: true, reminderLeadDays: true, reminderChannels: true, updatedAt: true, extractedMetadata: true },
  });
  if (!existing) return null;

  let documentId: string | null | undefined;
  let assetId: string | null | undefined;
  let subscriptionId: string | null | undefined;
  let billId: string | null | undefined;
  let warrantyId: string | null | undefined;

  if (db !== prisma) {
    documentId = data.documentId !== undefined ? await verifyTenantOptionalDoc(organizationId, data.documentId, db) : undefined;
    assetId = data.assetId !== undefined ? await verifyTenantOptionalAsset(organizationId, data.assetId, db) : undefined;
    subscriptionId = data.subscriptionId !== undefined ? await verifyTenantOptionalSubscription(organizationId, data.subscriptionId, db) : undefined;
    billId = data.billId !== undefined ? await verifyTenantOptionalBill(organizationId, data.billId, db) : undefined;
    warrantyId = data.warrantyId !== undefined ? await verifyTenantOptionalWarranty(organizationId, data.warrantyId, db) : undefined;
  } else {
    [documentId, assetId, subscriptionId, billId, warrantyId] = await Promise.all([
      data.documentId !== undefined ? verifyTenantOptionalDoc(organizationId, data.documentId, db) : Promise.resolve(undefined),
      data.assetId !== undefined ? verifyTenantOptionalAsset(organizationId, data.assetId, db) : Promise.resolve(undefined),
      data.subscriptionId !== undefined ? verifyTenantOptionalSubscription(organizationId, data.subscriptionId, db) : Promise.resolve(undefined),
      data.billId !== undefined ? verifyTenantOptionalBill(organizationId, data.billId, db) : Promise.resolve(undefined),
      data.warrantyId !== undefined ? verifyTenantOptionalWarranty(organizationId, data.warrantyId, db) : Promise.resolve(undefined),
    ]);
  }

  const effectiveDueDate = data.dueDate ?? existing.dueDate;
  const effectiveLead = data.reminderLeadDays ?? existing.reminderLeadDays ?? 7;
  const scheduleChanged = effectiveDueDate.getTime() !== existing.dueDate.getTime() ||
    effectiveLead !== (existing.reminderLeadDays ?? 7);

  const updatedAt = nextReminderVersion(existing.updatedAt);
  return db.lifeReminder.update({
    where: { ...where, updatedAt: existing.updatedAt },
    data: {
      updatedAt,
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.dueDate !== undefined && data.dueDate !== null ? { dueDate: data.dueDate } : {}),
      ...(scheduleChanged ? {
        reminderDate: computeReminderDate(effectiveDueDate, effectiveLead),
        extractedMetadata: { ...jsonObject(existing.extractedMetadata), scheduleRevision: updatedAt.getTime() },
      } : {}),
      ...(data.reminderLeadDays !== undefined ? { reminderLeadDays: data.reminderLeadDays } : {}),
      ...(data.reminderChannels !== undefined ? {
        reminderChannels: { ...jsonObject(existing.reminderChannels), ...data.reminderChannels },
      } : {}),
      ...(data.status !== undefined
        ? {
            status: data.status,
            completedAt: data.status === 'COMPLETED' ? new Date() : null,
          }
        : {}),
      ...(data.priority !== undefined ? { priority: data.priority } : {}),
      ...(data.isRecurring !== undefined ? { isRecurring: data.isRecurring } : {}),
      ...(data.recurrenceRule !== undefined ? { recurrenceRule: data.recurrenceRule } : {}),
      ...(documentId !== undefined ? { documentId } : {}),
      ...(assetId !== undefined ? { assetId } : {}),
      ...(subscriptionId !== undefined ? { subscriptionId } : {}),
      ...(billId !== undefined ? { billId } : {}),
      ...(warrantyId !== undefined ? { warrantyId } : {}),
    },
    include: {
      document: { select: DOCUMENT_SUMMARY_SELECT },
      asset: { select: { id: true, name: true, category: true } },
      subscription: { select: { id: true, name: true, provider: true } },
      bill: { select: { id: true, provider: true, amount: true, currency: true } },
      warranty: { select: { id: true, product: true, expirationDate: true } },
    },
  });
}

export async function deleteImportantDate(organizationId: string, id: string): Promise<boolean> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
    select: { id: true, updatedAt: true },
  });
  if (!existing) return false;
  await prisma.lifeReminder.delete({ where: { id, organizationId, updatedAt: existing.updatedAt } });
  return true;
}
