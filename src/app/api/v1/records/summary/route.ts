import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRecordUser } from '@/lib/records/api-auth';
import { normalizeMonthlyCost } from '@/lib/records/schemas';

export async function GET() {
  try {
    const { user, errorResponse } = await requireRecordUser(false);
    if (errorResponse && errorResponse.status !== 401) return errorResponse;
    if (!user) {
      return NextResponse.json({
        success: true,
        authenticated: false,
        counts: {
          subscriptions: 0,
          activeSubscriptions: 0,
          bills: 0,
          unpaidBills: 0,
          warranties: 0,
          expiringWarranties: 0,
          assets: 0,
          importantDates: 0,
          upcomingImportantDates: 0,
        },
        metrics: {
          monthlySubscriptionSpend: 0,
          unpaidBillsTotal: 0,
          totalAssetValue: 0,
        },
        vaultDocuments: [],
        approvedDocuments: [],
        linkOptions: {
          subscriptions: [],
          bills: [],
          warranties: [],
          assets: [],
        },
      });
    }

    const orgId = user.organizationId;
    const now = new Date();
    const in60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

    const [
      subscriptions,
      bills,
      warranties,
      assets,
      importantDatesCount,
      upcomingDatesCount,
      vaultDocuments,
      approvedDocuments,
    ] = await Promise.all([
      prisma.personalSubscription.findMany({
        where: { organizationId: orgId },
        select: { id: true, name: true, provider: true, price: true, currency: true, billingFrequency: true, status: true, nextPaymentDate: true },
        orderBy: { name: 'asc' },
      }),
      prisma.personalBill.findMany({
        where: { organizationId: orgId },
        select: { id: true, provider: true, amount: true, currency: true, paymentStatus: true, dueDate: true },
        orderBy: { dueDate: 'asc' },
      }),
      prisma.personalWarranty.findMany({
        where: { organizationId: orgId },
        select: { id: true, product: true, manufacturer: true, expirationDate: true, warrantyDuration: true },
        orderBy: { expirationDate: 'asc' },
      }),
      prisma.lifeAsset.findMany({
        where: { organizationId: orgId },
        select: { id: true, name: true, category: true, purchasePrice: true, estimatedValue: true, currency: true },
        orderBy: { name: 'asc' },
      }),
      prisma.lifeReminder.count({ where: { organizationId: orgId } }),
      prisma.lifeReminder.count({
        where: { organizationId: orgId, status: { in: ['UPCOMING', 'DUE_SOON', 'OVERDUE'] } },
      }),
      prisma.document.findMany({
        where: { organizationId: orgId, deletedAt: null },
        select: { id: true, name: true, documentType: true, mimeType: true, workflowStatus: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.document.findMany({
        where: { organizationId: orgId, deletedAt: null, workflowStatus: 'APPROVED' },
        select: { id: true, name: true, documentType: true, mimeType: true, analysis: true, createdAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 25,
      }),
    ]);

    const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE' || s.status === 'TRIAL');
    const monthlySubscriptionSpend = Number(
      activeSubs.reduce((sum, s) => sum + normalizeMonthlyCost(s.price, s.billingFrequency), 0).toFixed(2)
    );

    const unpaidBills = bills.filter((b) => b.paymentStatus !== 'PAID' && b.paymentStatus !== 'CANCELLED');
    const unpaidBillsTotal = Number(unpaidBills.reduce((sum, b) => sum + b.amount, 0).toFixed(2));

    const expiringWarranties = warranties.filter(
      (w) => w.expirationDate && w.expirationDate >= now && w.expirationDate <= in60Days
    );

    const totalAssetValue = Number(
      assets.reduce((sum, a) => sum + (a.estimatedValue ?? a.purchasePrice ?? 0), 0).toFixed(2)
    );

    return NextResponse.json({
      success: true,
      authenticated: true,
      counts: {
        subscriptions: subscriptions.length,
        activeSubscriptions: activeSubs.length,
        bills: bills.length,
        unpaidBills: unpaidBills.length,
        warranties: warranties.length,
        expiringWarranties: expiringWarranties.length,
        assets: assets.length,
        importantDates: importantDatesCount,
        upcomingImportantDates: upcomingDatesCount,
      },
      metrics: {
        monthlySubscriptionSpend,
        unpaidBillsTotal,
        totalAssetValue,
      },
      vaultDocuments,
      approvedDocuments: approvedDocuments.map((d) => ({
        id: d.id,
        name: d.name,
        documentType: d.documentType,
        mimeType: d.mimeType,
        createdAt: d.createdAt,
        intelligence: (d.analysis as any)?.intelligence ?? null,
      })),
      linkOptions: {
        subscriptions: subscriptions.map((s) => ({ id: s.id, label: `${s.name} (${s.provider})` })),
        bills: bills.map((b) => ({ id: b.id, label: `${b.provider} (${b.currency} ${b.amount.toFixed(2)})` })),
        warranties: warranties.map((w) => ({
          id: w.id,
          label: `${w.product}${w.manufacturer ? ` — ${w.manufacturer}` : ''}`,
          expirationDate: w.expirationDate,
          warrantyDuration: w.warrantyDuration,
        })),
        assets: assets.map((a) => ({ id: a.id, label: a.name })),
      },
    });
  } catch {
    return NextResponse.json({ error: 'Records summary unavailable' }, { status: 503 });
  }
}
