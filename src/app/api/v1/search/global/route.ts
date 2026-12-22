import { deadlineLabel } from '@/lib/reminders/calendar';
import { formatRecordCurrency } from '@/lib/records/spending';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit';

export interface GlobalSearchResultItem {
  id: string;
  title: string;
  category: 'Documents' | 'Subscriptions' | 'Bills' | 'Warranties' | 'Assets' | 'Important Dates & Reminders';
  snippet: string;
  href: string;
  type: 'document' | 'subscription' | 'bill' | 'warranty' | 'asset' | 'reminder';
  updatedAt: string;
}

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ success: false, error: 'Account not found' }, { status: 403 });
    }

    const rateLimitResult = await checkRateLimit(request, rateLimitConfigs.search, 'global-search', user.id);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { success: false, error: 'Too many search requests. Please wait a moment.' },
        { status: 429, headers: rateLimitResult.headers }
      );
    }

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim().slice(0, 200);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20));

    if (!q) {
      return NextResponse.json({
        success: true,
        query: '',
        total: 0,
        results: [],
      });
    }

    const orgId = user.organizationId;
    const words = q.toLowerCase().split(/\s+/).filter(w => w.length > 1).slice(0, 10);

    // Run all 6 tenant-scoped queries in parallel to minimize search latency
    const [docs, subscriptions, bills, warranties, assets, reminders] = await Promise.all([
      db.document.findMany({
        where: {
          organizationId: orgId,
          deletedAt: null,
          workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] },
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { summary: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
            { extractedText: { contains: q, mode: 'insensitive' } },
            ...(words.length > 0 ? [{ tags: { hasSome: words } }] : []),
          ],
        },
        select: {
          id: true,
          name: true,
          summary: true,
          description: true,
          extractedText: true,
          updatedAt: true,
        },
        take: limit,
        orderBy: { updatedAt: 'desc' },
      }),
      db.personalSubscription.findMany({
        where: {
          organizationId: orgId,
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { provider: { contains: q, mode: 'insensitive' } },
            { notes: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, updatedAt: true, name: true, provider: true, price: true, currency: true, billingFrequency: true, status: true },
        take: limit,
        orderBy: { updatedAt: 'desc' },
      }),
      db.personalBill.findMany({
        where: {
          organizationId: orgId,
          OR: [
            { provider: { contains: q, mode: 'insensitive' } },
            { notes: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, updatedAt: true, provider: true, amount: true, currency: true, dueDate: true, paymentStatus: true },
        take: limit,
        orderBy: { dueDate: 'asc' },
      }),
      db.personalWarranty.findMany({
        where: {
          organizationId: orgId,
          OR: [
            { product: { contains: q, mode: 'insensitive' } },
            { manufacturer: { contains: q, mode: 'insensitive' } },
            { notes: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, updatedAt: true, product: true, manufacturer: true, expirationDate: true, warrantyDuration: true },
        take: limit,
        orderBy: { expirationDate: 'asc' },
      }),
      db.lifeAsset.findMany({
        where: {
          organizationId: orgId,
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
            { identifier: { contains: q, mode: 'insensitive' } },
            { notes: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, updatedAt: true, name: true, category: true, purchasePrice: true, currency: true, identifier: true },
        take: limit,
        orderBy: { updatedAt: 'desc' },
      }),
      db.lifeReminder.findMany({
        where: {
          organizationId: orgId,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, updatedAt: true, title: true, category: true, dueDate: true, priority: true, status: true },
        take: limit,
        orderBy: { dueDate: 'asc' },
      }),
    ]);

    const results: GlobalSearchResultItem[] = [];

    // Format documents
    for (const doc of docs) {
      let snippet = doc.summary || doc.description || '';
      if (doc.extractedText && words.length > 0) {
        const text = doc.extractedText;
        if (!text.startsWith('%PDF-') && !text.includes('obj<</')) {
          let bestPos = -1;
          const folded = text.toLowerCase();
          for (const w of words) {
            const pos = folded.indexOf(w);
            if (pos !== -1 && (bestPos === -1 || pos < bestPos)) {
              bestPos = pos;
              if (pos === 0) break;
            }
          }
          if (bestPos !== -1) {
            const start = Math.max(0, bestPos - 40);
            const end = Math.min(text.length, bestPos + 160);
            snippet = (start > 0 ? '...' : '') + text.slice(start, end).trim() + (end < text.length ? '...' : '');
          }
        }
      }

      results.push({
        id: doc.id,
        title: doc.name,
        category: 'Documents',
        snippet: snippet || 'Encrypted document stored in vault',
        href: `/documents/${encodeURIComponent(doc.id)}`,
        type: 'document',
        updatedAt: doc.updatedAt.toISOString(),
      });
    }

    // Format subscriptions
    for (const sub of subscriptions) {
      results.push({
        id: sub.id,
        title: sub.name,
        category: 'Subscriptions',
        snippet: `${sub.provider} • ${formatRecordCurrency(sub.price, sub.currency)} / ${sub.billingFrequency.toLowerCase()} • Status: ${sub.status}`,
        href: `/records?tab=subscriptions&record=${encodeURIComponent(sub.id)}`,
        type: 'subscription',
        updatedAt: sub.updatedAt.toISOString(),
      });
    }

    // Format bills
    for (const bill of bills) {
      results.push({
        id: bill.id,
        title: `${bill.provider} Bill`,
        category: 'Bills',
        snippet: `${formatRecordCurrency(bill.amount, bill.currency)} • Due ${bill.dueDate.toLocaleDateString(undefined, { timeZone: 'UTC' })} • ${bill.paymentStatus}`,
        href: `/records?tab=bills&record=${encodeURIComponent(bill.id)}`,
        type: 'bill',
        updatedAt: bill.updatedAt.toISOString(),
      });
    }

    // Format warranties
    for (const war of warranties) {
      const exp = war.expirationDate ? `Expires ${war.expirationDate.toLocaleDateString(undefined, { timeZone: 'UTC' })}` : war.warrantyDuration || 'Active';
      results.push({
        id: war.id,
        title: `${war.product} Warranty`,
        category: 'Warranties',
        snippet: `${war.manufacturer || 'Manufacturer'} • ${exp}`,
        href: `/records?tab=warranties&record=${encodeURIComponent(war.id)}`,
        type: 'warranty',
        updatedAt: war.updatedAt.toISOString(),
      });
    }

    // Format assets
    for (const asset of assets) {
      const priceStr = asset.purchasePrice != null ? formatRecordCurrency(asset.purchasePrice, asset.currency) : 'Tracked Property';
      results.push({
        id: asset.id,
        title: asset.name,
        category: 'Assets',
        snippet: `${asset.category} • ${priceStr}${asset.identifier ? ` • ID: ${asset.identifier}` : ''}`,
        href: `/records?tab=assets&record=${encodeURIComponent(asset.id)}`,
        type: 'asset',
        updatedAt: asset.updatedAt.toISOString(),
      });
    }

    // Format reminders
    for (const rem of reminders) {
      results.push({
        id: rem.id,
        title: rem.title,
        category: 'Important Dates & Reminders',
        snippet: `${rem.category} • Due ${deadlineLabel(rem.dueDate, user.timezone).toLocaleDateString(undefined, { timeZone: 'UTC' })} • Priority: ${rem.priority} • Status: ${rem.status}`,
        href: `/reminders?id=${encodeURIComponent(rem.id)}`,
        type: 'reminder',
        updatedAt: rem.updatedAt.toISOString(),
      });
    }

    return NextResponse.json({
      success: true,
      query: q,
      total: results.length,
      results,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    console.error('Global search failed');
    return NextResponse.json(
      { success: false, error: 'Search failed' },
      { status: 500 }
    );
  }
}
