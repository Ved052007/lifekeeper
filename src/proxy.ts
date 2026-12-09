import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

export const isProtectedRoute = createRouteMatcher([
  '/dashboard(.*)',
  '/documents(.*)',
  '/records(.*)',
  '/subscriptions(.*)',
  '/reminders(.*)',
  '/chat(.*)',
  '/settings(.*)',
])

const proxy = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect()
  }
}, { clockSkewInMs: 60_000 })

export { proxy }
export default proxy

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|m?js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
