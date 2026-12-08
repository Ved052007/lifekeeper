import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as typeof globalThis & { prisma?: PrismaClient }

function sanitizeDbUrl(raw: string): string {
  if (raw.includes('%40')) return raw;
  const match = raw.match(/^(postgresql:\/\/[^:]+:)(.*)@(aws-0-.*)$/);
  return match ? `${match[1]}${encodeURIComponent(match[2])}@${match[3]}` : raw;
}

if (process.env.DATABASE_URL) {
  process.env.DATABASE_URL = sanitizeDbUrl(process.env.DATABASE_URL);
}
if (process.env.DIRECT_URL) {
  process.env.DIRECT_URL = sanitizeDbUrl(process.env.DIRECT_URL);
}

// Prisma connects on the first query, so missing or unavailable persistence fails at
// the caller and can be reported without fabricating successful reads or writes.
export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export const db = prisma;
export default prisma;
