import { TenantContext, createTenantDb } from '@/lib/tenant-context';
import { db } from '@/lib/db';

jest.mock('@/lib/db', () => ({
  db: {
    $transaction: jest.fn(),
    $executeRaw: jest.fn(),
  },
}));

describe('TenantContext', () => {
  const mockTx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    document: { findMany: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (db.$transaction as jest.Mock).mockImplementation(async (callback: (tx: any) => Promise<any>) => {
      return await callback(mockTx);
    });
  });

  test('requires a non-empty organizationId', () => {
    expect(() => new TenantContext('')).toThrow('TenantContext requires a non-empty organizationId');
  });

  test('executes operation inside a single transaction with transaction-local context (is_local = true)', async () => {
    const tenant = new TenantContext('org_test_123');
    const operation = jest.fn().mockResolvedValue({ success: true, count: 5 });

    const result = await tenant.executeInContext(operation);

    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(mockTx.$executeRaw).toHaveBeenCalledTimes(1);
    // Verify the query sets app.current_organization_id with is_local=true
    const queryCall = mockTx.$executeRaw.mock.calls[0];
    const sqlTemplate = queryCall[0].join('');
    expect(sqlTemplate).toContain("set_config('app.current_organization_id'");
    expect(sqlTemplate).toContain('true');
    expect(queryCall[1]).toBe('org_test_123');

    expect(operation).toHaveBeenCalledWith(mockTx);
    expect(result).toEqual({ success: true, count: 5 });
  });

  test('does not leak connection settings when transaction throws error', async () => {
    const tenant = new TenantContext('org_error_tenant');
    const failingOp = jest.fn().mockRejectedValue(new Error('Database query failed'));

    await expect(tenant.executeInContext(failingOp)).rejects.toThrow('Database query failed');
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(mockTx.$executeRaw).toHaveBeenCalledTimes(1);
  });

  test('createTenantDb creates a properly bound tenant database client', async () => {
    const tenantDb = createTenantDb('org_bound_tenant');
    expect(tenantDb.organizationId).toBe('org_bound_tenant');
    expect(tenantDb.prisma).toBe(db);

    const testOp = jest.fn().mockResolvedValue('ok');
    const res = await tenantDb.executeInContext(testOp);
    expect(res).toBe('ok');
    expect(testOp).toHaveBeenCalledWith(mockTx);
  });
});
