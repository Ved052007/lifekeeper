import { prisma } from '@/lib/db';
import { crudAuditLogger } from '@/lib/audit/crud-audit-logger';

export interface SecurityMonitorEventInput {
  type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  source: string;
  organizationId: string;
  userId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
  timestamp?: Date;
}

export class SecurityMonitor {
  static async monitorEvent(event: SecurityMonitorEventInput): Promise<void> {
    try {
      await crudAuditLogger.logCRUDOperation(
        {
          organizationId: event.organizationId,
          userId: event.userId,
          source: event.source,
          ipAddress: event.ipAddress,
          userAgent: event.userAgent,
          metadata: event.metadata,
        },
        'SECURITY',
        'SECURITY_VIOLATION',
        event.severity === 'LOW' ? 'INFO' : event.severity === 'MEDIUM' ? 'WARN' : 'ERROR'
      );

      // Avoid recursive anomaly scans for anomaly events themselves
      if (event.type !== 'ANOMALOUS_USAGE' && event.organizationId && event.organizationId !== 'unknown') {
        const meta = event.metadata || {};
        if (meta.eventType === 'failed_login') {
          await prisma.auditLog
            .findMany({
              where: {
                organizationId: event.organizationId,
                eventType: 'USER_LOGIN_FAILED',
              },
              take: 20,
            })
            .catch(() => []);

          await prisma.securityIncident.create({
            data: {
              organizationId: event.organizationId,
              incidentType: 'SUSPICIOUS_ACTIVITY',
              severity: event.severity,
              title: 'Multiple Failed Login Attempts',
              description: event.description,
              source: event.source,
              affectedSystems: ['authentication'],
            },
          });
        } else if (event.severity === 'HIGH' || event.severity === 'CRITICAL') {
          await prisma.securityIncident
            .create({
              data: {
                organizationId: event.organizationId,
                incidentType: 'SUSPICIOUS_ACTIVITY',
                severity: event.severity,
                title: event.description.slice(0, 120),
                description: event.description,
                source: event.source,
                affectedSystems: ['api'],
              },
            })
            .catch(() => undefined);
        }
      }
    } catch (error) {
      console.error('SecurityMonitor.monitorEvent failed:', error);
    }
  }

  static async monitorAPIAccess(
    endpoint: string,
    method: string,
    organizationId: string,
    userId?: string,
    ipAddress?: string,
    userAgent?: string,
    responseTime?: number,
    statusCode?: number
  ): Promise<void> {
    if (statusCode && statusCode >= 400) {
      await crudAuditLogger
        .logCRUDOperation(
          {
            organizationId,
            userId,
            endpoint,
            method,
            ipAddress,
            userAgent,
            responseTime,
            statusCode,
          },
          'API',
          'API_REQUEST_FAILED',
          statusCode >= 500 ? 'ERROR' : 'WARN'
        )
        .catch(() => undefined);
    }
  }

  static async getSecurityDashboard(organizationId?: string) {
    if (!organizationId) {
      return {
        organizationId: 'default',
        timeWindow: '24h',
        events: {
          total: 0,
          bySeverity: { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 },
          recent: [],
        },
        alerts: {
          total: 0,
          unacknowledged: 0,
          recent: [],
        },
        rules: {
          total: 0,
          enabled: 0,
        },
      };
    }

    const incidents = await prisma.securityIncident
      .findMany({
        where: { organizationId },
        orderBy: { detectedAt: 'desc' },
        take: 20,
      })
      .catch(() => []);

    const bySeverity = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
    for (const item of incidents) {
      if (item.severity in bySeverity) {
        bySeverity[item.severity as keyof typeof bySeverity] += 1;
      }
    }

    return {
      organizationId,
      timeWindow: '24h',
      events: {
        total: incidents.length,
        bySeverity,
        recent: incidents,
      },
      alerts: {
        total: incidents.length,
        unacknowledged: incidents.filter((i) => !i.acknowledged).length,
        recent: incidents,
      },
      rules: {
        total: 0,
        enabled: 0,
      },
    };
  }
}
