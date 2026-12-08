import { getCurrentUser } from '@/lib/auth'

export async function getOrganizationId(_userId?: string): Promise<string | null> {
  const user = await getCurrentUser()
  return user?.organizationId ?? null
}
