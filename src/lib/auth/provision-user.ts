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

  const slugBase = (resolvedEmail.split('@')[0] || 'vault')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
  const org = await prisma.organization.create({
    data: {
      name: `${input.firstName || 'Personal'} Life Vault`,
      slug: `${slugBase}-${Date.now()}`,
      billingEmail: resolvedEmail,
    },
  })

  return prisma.user.create({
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
}
