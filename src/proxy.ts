import type { NextFetchEvent, NextRequest } from 'next/server'
import { clerkFrontendApiProxy, clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

export const isProtectedRoute = createRouteMatcher([
  '/dashboard(.*)',
  '/documents(.*)',
  '/records(.*)',
  '/subscriptions(.*)',
  '/reminders(.*)',
  '/chat(.*)',
  '/settings(.*)',
])

const proxyUrl = process.env.NEXT_PUBLIC_CLERK_PROXY_URL
const authMiddleware = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect()
  }
}, {
  clockSkewInMs: 60_000,
  signInUrl: '/sign-in',
  signUpUrl: '/sign-up',
  // Handle the proxy below so deployment credentials never reach Clerk.
  frontendApiProxy: { enabled: false },
})

export function proxy(req: NextRequest, event: NextFetchEvent) {
  const url = new URL(req.url)
  if (url.pathname !== '/__clerk' && !url.pathname.startsWith('/__clerk/')) {
    return authMiddleware(req, event)
  }

  if (!proxyUrl || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith('pk_live_') ||
      !process.env.CLERK_SECRET_KEY?.startsWith('sk_live_') ||
      url.protocol !== 'https:' || proxyUrl !== url.origin + '/__clerk' ||
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') !== url.origin ||
      req.headers.get('host') !== url.host) {
    return new Response(null, { status: 404 })
  }

  const headers = new Headers()
  req.headers.forEach((value, name) => {
    if (['accept', 'accept-language', 'content-type', 'origin', 'user-agent', 'x-forwarded-for'].includes(name)
        || name.startsWith('x-clerk-') || name.startsWith('sec-fetch-')) {
      headers.set(name, value)
    }
  })
  const cookies = (req.headers.get('cookie') ?? '').split(';')
    .map(cookie => cookie.trim())
    .filter(cookie => /^__(?:client|session|clerk|refresh|cf_bm)(?:_[\w-]+)?=/.test(cookie))
  if (cookies.length) headers.set('cookie', cookies.join('; '))
  for (const key of [...url.searchParams.keys()]) {
    if (/^x-vercel-/i.test(key)) url.searchParams.delete(key)
  }

  const request = new Request(url, {
    method: req.method,
    headers,
    body: req.body,
    duplex: 'half',
  } as RequestInit)
  return clerkFrontendApiProxy(request, { proxyPath: '/__clerk' })
}

export default proxy

export const config = {
  matcher: [
    '/__clerk/(.*)',
    '/((?!_next|[^?]*\\.(?:html?|css|m?js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
