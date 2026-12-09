import { randomUUID } from 'crypto'
import { prisma } from '@/lib/db'

export interface ProvisionUserInput {
  id?: string
  clerkId?: string
  email?: string | null
  emailAddresses?: Array<{ emailAddress: string }>
  firstName?: string | null
  lastName?: string | null
  imageUrl?: string | null
}

async function runInTransaction<T>(fn: (tx: typeof prisma) => Promise<T>): Promise<T> {
  if (typeof (prisma as any).$transaction === 'function') {
    return (prisma as any).$transaction(async (tx: typeof prisma) => fn(tx), {
      maxWait: 10000,
      timeout: 15000,
    })
  }
  return fn(prisma)
}

export async function provisionUser(input: ProvisionUserInput) {
  const resolvedClerkId = input.clerkId || input.id || ''
  const resolvedEmail =
    input.email ||
    input.emailAddresses?.[0]?.emailAddress ||
    `${resolvedClerkId || 'user'}@lifekeeper.local`

  const existing = await prisma.user.findUnique({
    where: { clerkId: resolvedClerkId },
    include: { organization: true },
  })
  if (existing) return existing

  const slugBase =
    (resolvedEmail.split('@')[0] || 'vault')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'vault'

  try {
    return await runInTransaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: `${input.firstName || 'Personal'} Life Vault`,
          slug: `${slugBase}-${Date.now()}-${randomUUID().slice(0, 6)}`,
          billingEmail: resolvedEmail,
        },
      })

      return tx.user.create({
        data: {
          clerkId: resolvedClerkId,
          email: resolvedEmail,
          firstName: input.firstName ?? null,
          lastName: input.lastName ?? null,
          imageUrl: input.imageUrl ?? null,
          role: 'OWNER',
          organizationId: org.id,
        },
        include: { organization: true },
      })
    })
  } catch (err: any) {
    if (err?.code === 'P2002') {
      const raced = await prisma.user.findUnique({
        where: { clerkId: resolvedClerkId },
        include: { organization: true },
      })
      if (raced) return raced
    }
    throw err
  }
}
