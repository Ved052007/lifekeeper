import { prisma } from '@/lib/db';
import type { Prisma } from '@prisma/client';

export async function resolveAuditScope(
  clerkUserId: string
): Promise<{ userId: string; organizationId: string } | null> {
  if (!prisma.user?.findUnique) {
    return null;
  }
  const user = await prisma.user.findUnique({
    where: { clerkId: clerkUserId, deletedAt: null, organization: { deletedAt: null } },
    select: { id: true, organizationId: true },
  });
  if (!user?.organizationId) {
    return null;
  }
  return { userId: user.id, organizationId: user.organizationId };
}

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function buildAuditWhere(params: Record<string, any>): Prisma.AuditLogWhereInput {
  const where: Prisma.AuditLogWhereInput = {};

  if (params.organizationId) {
    where.organizationId = params.organizationId;
  }
  if (params.userId) {
    where.userId = params.userId;
  }
  if (params.startDate || params.endDate) {
    where.createdAt = {
      ...(params.startDate ? { gte: params.startDate } : {}),
      ...(params.endDate ? { lte: params.endDate } : {}),
    };
  }
  if (Array.isArray(params.eventTypes) && params.eventTypes.length > 0) {
    where.eventType = { in: params.eventTypes };
  }
  if (Array.isArray(params.categories) && params.categories.length > 0) {
    where.category = { in: params.categories };
  }
  if (Array.isArray(params.severities) && params.severities.length > 0) {
    where.severity = { in: params.severities };
  }
  if (params.resourceId) {
    where.resourceId = params.resourceId;
  }
  if (params.resourceType) {
    where.resource = params.resourceType;
  }
  if (params.ipAddress) {
    where.ipAddress = params.ipAddress;
  }
  if (params.correlationId) {
    where.requestId = params.correlationId;
  }
  if (params.searchTerm) {
    where.OR = [
      { message: { contains: params.searchTerm, mode: 'insensitive' } },
      { description: { contains: params.searchTerm, mode: 'insensitive' } },
      { resource: { contains: params.searchTerm, mode: 'insensitive' } },
      { action: { contains: params.searchTerm, mode: 'insensitive' } },
    ];
  }

  return where;
}

export class AuditQueryService {
  async queryLogs(
    params: Record<string, any> = {},
    options: { page?: number; limit?: number; sortBy?: string; sortOrder?: string } = {}
  ) {
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(100, Math.max(1, options.limit ?? 50));
    const sortBy = ['createdAt', 'severity', 'eventType'].includes(options.sortBy || '')
      ? (options.sortBy as 'createdAt' | 'severity' | 'eventType')
      : 'createdAt';
    const sortOrder = options.sortOrder === 'asc' ? 'asc' : 'desc';

    const where = buildAuditWhere(params);

    if (!prisma.auditLog?.findMany) {
      return {
        logs: [] as any[],
        total: 0,
        page,
        limit,
        totalPages: 0,
        hasNext: false,
        hasPrev: page > 1,
      };
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      logs,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }

  async getLogById(
    id: string,
    scope?: { userId?: string; organizationId?: string }
  ): Promise<any | null> {
    if (!prisma.auditLog?.findFirst) {
      return null;
    }

    return prisma.auditLog.findFirst({
      where: {
        id,
        ...(scope?.organizationId ? { organizationId: scope.organizationId } : {}),
        ...(scope?.userId ? { userId: scope.userId } : {}),
      },
    });
  }

  async getLogsByCorrelationId(
    correlationId: string,
    scope?: { userId?: string; organizationId?: string }
  ): Promise<any[]> {
    if (!prisma.auditLog?.findMany) {
      return [];
    }

    return prisma.auditLog.findMany({
      where: {
        requestId: correlationId,
        ...(scope?.organizationId ? { organizationId: scope.organizationId } : {}),
        ...(scope?.userId ? { userId: scope.userId } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getUserActivitySummary(
    userId: string,
    startDate?: Date,
    endDate?: Date,
    organizationId?: string
  ) {
    if (!prisma.auditLog?.findMany) {
      return {
        totalActions: 0,
        actionsByCategory: {},
        actionsByType: {},
        recentActivity: [],
        totalEvents: 0,
        byCategory: {},
        byEventType: {},
      };
    }

    const logs = await prisma.auditLog.findMany({
      where: buildAuditWhere({ userId, organizationId, startDate, endDate }),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        createdAt: true,
        category: true,
        eventType: true,
        severity: true,
        action: true,
        message: true,
        resource: true,
        resourceId: true,
      },
    });

    const byCategory: Record<string, number> = {};
    const byEventType: Record<string, number> = {};
    for (const entry of logs) {
      byCategory[entry.category] = (byCategory[entry.category] ?? 0) + 1;
      byEventType[entry.eventType] = (byEventType[entry.eventType] ?? 0) + 1;
    }

    return {
      totalActions: logs.length,
      actionsByCategory: byCategory,
      actionsByType: byEventType,
      recentActivity: logs.slice(0, 50),
      totalEvents: logs.length,
      byCategory,
      byEventType,
    };
  }

  async getSecurityEvents(
    startDate?: Date,
    endDate?: Date,
    severities?: any[],
    userId?: string,
    organizationId?: string
  ) {
    if (!prisma.auditLog?.findMany) {
      return { events: [], total: 0 };
    }

    const where = buildAuditWhere({ userId, organizationId, startDate, endDate, severities });
    const [events, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { events, total };
  }

  async getSystemHealth(
    startDate?: Date,
    endDate?: Date,
    userId?: string,
    organizationId?: string
  ) {
    if (!prisma.auditLog?.count) {
      return { status: 'healthy', errorRate: 0, totalEvents: 0 };
    }

    const baseWhere = buildAuditWhere({ userId, organizationId, startDate, endDate });
    const [totalEvents, errorEvents] = await Promise.all([
      prisma.auditLog.count({ where: baseWhere }),
      prisma.auditLog.count({
        where: {
          ...baseWhere,
          severity: { in: ['ERROR', 'CRITICAL'] },
        },
      }),
    ]);

    const errorRate = totalEvents > 0 ? errorEvents / totalEvents : 0;
    const status = errorRate > 0.1 ? 'degraded' : 'healthy';
    return { status, errorRate, totalEvents };
  }

  async exportLogs(params: Record<string, any> = {}, format = 'json') {
    const fmt = String(format).toLowerCase();
    const mimeType =
      fmt === 'csv'
        ? 'text/csv; charset=utf-8'
        : fmt === 'pdf'
          ? 'application/pdf'
          : 'application/json';

    const logs = prisma.auditLog?.findMany
      ? await prisma.auditLog.findMany({
          where: buildAuditWhere(params),
          orderBy: { createdAt: 'desc' },
          take: 5000,
        })
      : [];

    const data =
      fmt === 'csv'
        ? [
            'id,createdAt,eventType,category,severity,action,resource,resourceId,message',
            ...logs.map((row) =>
              [
                sanitizeCsvCell(row.id),
                sanitizeCsvCell(row.createdAt?.toISOString?.() ?? row.createdAt),
                sanitizeCsvCell(row.eventType),
                sanitizeCsvCell(row.category),
                sanitizeCsvCell(row.severity),
                sanitizeCsvCell(row.action),
                sanitizeCsvCell(row.resource),
                sanitizeCsvCell(row.resourceId),
                sanitizeCsvCell(row.message),
              ].join(',')
            ),
          ].join('\n')
        : JSON.stringify(logs);

    return {
      data,
      contentType: mimeType,
      mimeType,
      filename: `audit-logs-${Date.now()}.${fmt === 'csv' ? 'csv' : 'json'}`,
    };
  }
}
