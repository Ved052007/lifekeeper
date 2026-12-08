import { ErrorSeverity, ErrorCategory } from '@/hooks/use-error-handler';

export interface ErrorAnalytics {
  totalErrors: number;
  errorsByCategory: Record<ErrorCategory, number>;
  errorsBySeverity: Record<ErrorSeverity, number>;
  errorsBySource: Record<string, number>;
  errorsByFeature: Record<string, number>;
  errorRate: number;
  trends: {
    last24Hours: number;
    last7Days: number;
    last30Days: number;
  };
  topErrors: Array<{
    fingerprint: string;
    count: number;
    lastSeen: Date;
    message: string;
  }>;
  correlatedErrors: Array<{
    pattern: string;
    errors: any[];
    impact: string;
  }>;
}

class ErrorRegistry {
  private entries: any[] = [];
  register(err: any) {
    this.entries.push(err);
  }
  getAll() {
    return this.entries;
  }
  clear() {
    this.entries = [];
  }
}

const registry = new ErrorRegistry();

export function getErrorRegistry() {
  return registry;
}

export function getErrorAnalytics(_timeRange?: { start: Date; end: Date }): ErrorAnalytics {
  return {
    totalErrors: 0,
    errorsByCategory: {
      [ErrorCategory.NETWORK]: 0,
      [ErrorCategory.AI_SERVICE]: 0,
      [ErrorCategory.API]: 0,
      [ErrorCategory.VALIDATION]: 0,
      [ErrorCategory.AUTHENTICATION]: 0,
      [ErrorCategory.AUTHORIZATION]: 0,
      [ErrorCategory.PERFORMANCE]: 0,
      [ErrorCategory.DATA_INTEGRITY]: 0,
      [ErrorCategory.EXTERNAL_SERVICE]: 0,
      [ErrorCategory.USER_INPUT]: 0,
      [ErrorCategory.SYSTEM]: 0,
      [ErrorCategory.UNKNOWN]: 0,
    },
    errorsBySeverity: {
      [ErrorSeverity.CRITICAL]: 0,
      [ErrorSeverity.HIGH]: 0,
      [ErrorSeverity.MEDIUM]: 0,
      [ErrorSeverity.LOW]: 0,
    },
    errorsBySource: {},
    errorsByFeature: {},
    errorRate: 0,
    trends: { last24Hours: 0, last7Days: 0, last30Days: 0 },
    topErrors: [],
    correlatedErrors: [],
  };
}
