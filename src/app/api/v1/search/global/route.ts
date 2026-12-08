import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db';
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

    const user = await db.user.findUnique({
      where: { clerkId: userId },
      select: { id: true, organizationId: true },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: 'Account not found' }, { status: 403 });
    }

    const rateLimitResult = await checkRateLimit(request, rateLimitConfigs.search, 'global-search');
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
          mimeType: true,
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
        take: limit,
        orderBy: { dueDate: 'asc' },
      }),
    ]);

    const results: GlobalSearchResultItem[] = [];

    // Format documents
    for (const doc of docs) {
      let snippet = doc.summary || doc.description || '';
      if (doc.extractedText && (!snippet || words.length > 0)) {
        const text = doc.extractedText;
        if (!text.startsWith('%PDF-') && !text.includes('obj<</')) {
          let bestPos = -1;
          for (const w of words) {
            const pos = text.toLowerCase().indexOf(w);
            if (pos !== -1 && (bestPos === -1 || pos < bestPos)) {
              bestPos = pos;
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
        href: `/documents/${doc.id}`,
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
        snippet: `${sub.provider} • $${sub.price.toFixed(2)} ${sub.currency} / ${sub.billingFrequency.toLowerCase()} • Status: ${sub.status}`,
        href: `/records?type=subscription&id=${sub.id}`,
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
        snippet: `$${bill.amount.toFixed(2)} ${bill.currency} • Due ${bill.dueDate.toLocaleDateString()} • ${bill.paymentStatus}`,
        href: `/records?type=bill&id=${bill.id}`,
        type: 'bill',
        updatedAt: bill.updatedAt.toISOString(),
      });
    }

    // Format warranties
    for (const war of warranties) {
      const exp = war.expirationDate ? `Expires ${war.expirationDate.toLocaleDateString()}` : war.warrantyDuration || 'Active';
      results.push({
        id: war.id,
        title: `${war.product} Warranty`,
        category: 'Warranties',
        snippet: `${war.manufacturer || 'Manufacturer'} • ${exp}`,
        href: `/records?type=warranty&id=${war.id}`,
        type: 'warranty',
        updatedAt: war.updatedAt.toISOString(),
      });
    }

    // Format assets
    for (const asset of assets) {
      const priceStr = asset.purchasePrice ? `$${asset.purchasePrice.toFixed(2)} ${asset.currency}` : 'Tracked Property';
      results.push({
        id: asset.id,
        title: asset.name,
        category: 'Assets',
        snippet: `${asset.category} • ${priceStr}${asset.identifier ? ` • ID: ${asset.identifier}` : ''}`,
        href: `/records?type=asset&id=${asset.id}`,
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
        snippet: `${rem.category} • Due ${rem.dueDate.toLocaleDateString()} • Priority: ${rem.priority} • Status: ${rem.status}`,
        href: `/reminders?id=${rem.id}`,
        type: 'reminder',
        updatedAt: rem.updatedAt.toISOString(),
      });
    }

    return NextResponse.json({
      success: true,
      query: q,
      total: results.length,
      results,
    });
  } catch (error: any) {
    console.error('Global search error:', error);
    return NextResponse.json(
      { success: false, error: 'Search failed' },
      { status: 500 }
    );
  }
}
