import { NextResponse } from 'next/server'

export type WebhookEvent = {
  type: string
  data: Record<string, any>
}

export async function auth() {
  return {
    userId: null as string | null,
    orgId: null as string | null,
    orgRole: null as string | null,
    sessionId: null as string | null,
    getToken: async () => null as string | null,
  }
}

export function getAuth(_req?: any) {
  return {
    userId: null as string | null,
    orgId: null as string | null,
    orgRole: null as string | null,
    sessionId: null as string | null,
    getToken: async () => null as string | null,
  }
}

export async function currentUser() {
  return null as any
}

export async function verifyToken(_token: string, _options?: any) {
  return { sub: null as string | null }
}

export function createRouteMatcher(_patterns: string[]) {
  return (_req: any) => false
}

export function clerkMiddleware(
  handler?: (auth: { protect: () => Promise<void> }, req: Request) => Promise<Response | void> | Response | void
) {
  return async (req: Request) => {
    if (handler) {
      const result = await handler({ protect: async () => {} }, req)
      if (result) return result
    }
    return NextResponse.next()
  }
}

export async function clerkClient() {
  return {
    users: {
      getUser: async () => null,
      deleteUser: async () => ({}),
      updateUser: async () => ({}),
    },
    organizations: {
      getOrganization: async () => null,
    },
  }
}

export function clerkFrontendApiProxy() {
  return new Response(null, { status: 404 })
}
