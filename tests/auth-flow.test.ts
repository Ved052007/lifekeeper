import { provisionUser } from '@/lib/auth/provision-user';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { auth, currentUser } from '@clerk/nextjs/server';
import { isProtectedRoute } from '@/proxy';

jest.mock('@/lib/db', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    organization: {
      create: jest.fn(),
    },
  },
}));

jest.mock('@clerk/nextjs/server', () => ({
  auth: jest.fn(),
  currentUser: jest.fn(),
  clerkMiddleware: jest.fn((fn) => fn),
  createRouteMatcher: jest.fn((patterns: string[]) => {
    return (req: { nextUrl: { pathname: string } }) => {
      const pathname = req.nextUrl.pathname;
      return patterns.some((p) => {
        const base = p.replace(/\(\.\*\)/g, '');
        return pathname.startsWith(base);
      });
    };
  }),
}));

describe('Lifekeeper Authentication & Session Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Route Protection in Next.js Proxy', () => {
    test('protects private Lifekeeper application routes', () => {
      const protectedRoutes = [
        '/dashboard',
        '/dashboard/overview',
        '/documents',
        '/documents/vault',
        '/records',
        '/subscriptions',
        '/reminders',
        '/chat',
        '/settings',
      ];

      protectedRoutes.forEach((route) => {
        const isMatched = isProtectedRoute({ nextUrl: { pathname: route } } as any);
        expect(isMatched).toBe(true);
      });
    });

    test('allows public access to landing, sign-in, sign-up, and shared routes', () => {
      const publicRoutes = [
        '/',
        '/sign-in',
        '/sign-in/factor-one',
        '/sign-up',
        '/api/webhooks/clerk',
        '/shared/token-123',
      ];

      publicRoutes.forEach((route) => {
        const isMatched = isProtectedRoute({ nextUrl: { pathname: route } } as any);
        expect(isMatched).toBe(false);
      });
    });
  });

  describe('User Auto-Provisioning (provisionUser)', () => {
    test('returns existing user if already provisioned in database', async () => {
      const existingUser = {
        id: 'usr_123',
        clerkId: 'user_clerk_123',
        email: 'test@example.com',
        role: 'OWNER',
        organization: { id: 'org_123', name: 'Personal Life Vault' },
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(existingUser);

      const result = await provisionUser({
        clerkId: 'user_clerk_123',
        email: 'test@example.com',
      });

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { clerkId: 'user_clerk_123' },
        include: { organization: true },
      });
      expect(prisma.organization.create).not.toHaveBeenCalled();
      expect(result).toEqual(existingUser);
    });

    test('provisions new User and default Organization with OWNER role when user is new', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.organization.create as jest.Mock).mockResolvedValue({
        id: 'org_new_1',
        name: 'John Personal Life Vault',
        slug: 'john-doe-123456',
        billingEmail: 'john@example.com',
      });
      (prisma.user.create as jest.Mock).mockResolvedValue({
        id: 'usr_new_1',
        clerkId: 'user_clerk_new',
        email: 'john@example.com',
        firstName: 'John',
        lastName: 'Doe',
        role: 'OWNER',
        organizationId: 'org_new_1',
      });

      const result = await provisionUser({
        clerkId: 'user_clerk_new',
        email: 'john@example.com',
        firstName: 'John',
        lastName: 'Doe',
      });

      expect(prisma.organization.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          billingEmail: 'john@example.com',
        }),
      });
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clerkId: 'user_clerk_new',
          email: 'john@example.com',
          firstName: 'John',
          lastName: 'Doe',
          role: 'OWNER',
        }),
        include: { organization: true },
      });
      expect(result.role).toBe('OWNER');
    });
  });

  describe('Session Retrieval (getCurrentUser)', () => {
    test.each([
      { deletedAt: new Date(), organization: { deletedAt: null } },
      { deletedAt: null, organization: { deletedAt: new Date() } },
    ])('rejects deactivated sessions in both direct lookup and a provisioning race', async record => {
      const userId = 'fixture';
      (auth as unknown as jest.Mock).mockResolvedValue({ userId });
      (prisma.user.findFirst as jest.Mock).mockResolvedValueOnce({ ...record, clerkId: userId });
      expect(await getCurrentUser()).toBeNull();
      expect(currentUser).not.toHaveBeenCalled();
      (prisma.user.findFirst as jest.Mock).mockResolvedValueOnce(null);
      (currentUser as unknown as jest.Mock).mockResolvedValueOnce({ id: userId });
      (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({ ...record, clerkId: userId });
      expect(await getCurrentUser()).toBeNull();
      expect(prisma.organization.create).not.toHaveBeenCalled();
    });

    test('does not provision a different profile or log a private lookup failure', async () => {
      (auth as unknown as jest.Mock).mockResolvedValue({ userId: 'fixture' });
      (prisma.user.findFirst as jest.Mock).mockResolvedValueOnce(null);
      (currentUser as unknown as jest.Mock).mockResolvedValueOnce({ id: 'other' });
      expect(await getCurrentUser()).toBeNull();
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      try {
        (prisma.user.findFirst as jest.Mock).mockRejectedValueOnce(new Error('private fixture'));
        expect(await getCurrentUser()).toBeNull();
        expect(JSON.stringify(warn.mock.calls)).not.toContain('private fixture');
      } finally { warn.mockRestore(); }
    });

    test('returns null when user is not authenticated in Clerk', async () => {
      (auth as unknown as jest.Mock).mockResolvedValue({ userId: null });

      const user = await getCurrentUser();
      expect(user).toBeNull();
      expect(prisma.user.findFirst).not.toHaveBeenCalled();
    });

    test('returns existing non-deleted user with organization', async () => {
      (auth as unknown as jest.Mock).mockResolvedValue({ userId: 'user_clerk_test' });
      const dbUser = {
        id: 'usr_abc',
        clerkId: 'user_clerk_test',
        deletedAt: null,
        organization: { id: 'org_abc', name: 'Personal Life Vault' },
      };
      (prisma.user.findFirst as jest.Mock).mockResolvedValue(dbUser);

      const user = await getCurrentUser();
      expect(user).toEqual(dbUser);
    });

    test('auto-provisions user on the fly if user is authenticated in Clerk but missing in PostgreSQL', async () => {
      (auth as unknown as jest.Mock).mockResolvedValue({ userId: 'user_clerk_unprovisioned' });
      (prisma.user.findFirst as jest.Mock).mockResolvedValue(null);
      (currentUser as unknown as jest.Mock).mockResolvedValue({
        id: 'user_clerk_unprovisioned',
        firstName: 'Alice',
        lastName: 'Smith',
        emailAddresses: [{ emailAddress: 'alice@example.com' }],
      });
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.organization.create as jest.Mock).mockResolvedValue({
        id: 'org_alice',
        name: 'Alice Personal Life Vault',
      });
      (prisma.user.create as jest.Mock).mockResolvedValue({
        id: 'usr_alice',
        clerkId: 'user_clerk_unprovisioned',
        email: 'alice@example.com',
        role: 'OWNER',
      });

      const user = await getCurrentUser();
      expect(currentUser).toHaveBeenCalled();
      expect(prisma.organization.create).toHaveBeenCalled();
      expect(prisma.user.create).toHaveBeenCalled();
      expect(user?.role).toBe('OWNER');
    });
  });
});
