'use client'

import React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export function ClerkProvider({ children }: { children: React.ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function useAuth() {
  return {
    isLoaded: true,
    isSignedIn: false,
    userId: null as string | null,
    sessionId: null as string | null,
    orgId: null as string | null,
    orgRole: null as string | null,
    orgSlug: null as string | null,
    has: () => false,
    signOut: async () => {},
    getToken: async () => null as string | null,
  }
}

export function useUser() {
  return {
    isLoaded: true,
    isSignedIn: false,
    user: null as any,
  }
}

export function useClerk() {
  return {
    signOut: async () => {},
    openSignIn: () => {},
    openSignUp: () => {},
  }
}

export function UserButton(_props: any) {
  return null
}

export function SignInButton({ children }: { children?: React.ReactNode; [key: string]: any }) {
  const router = useRouter()
  if (children) {
    return (
      <span onClick={() => router.push('/sign-in' as any)} className="contents cursor-pointer">
        {children}
      </span>
    )
  }
  return (
    <Link href={'/sign-in' as any} className="inline-flex items-center px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium">
      Sign In
    </Link>
  )
}

export function SignUpButton({ children }: { children?: React.ReactNode; [key: string]: any }) {
  const router = useRouter()
  if (children) {
    return (
      <span onClick={() => router.push('/sign-up' as any)} className="contents cursor-pointer">
        {children}
      </span>
    )
  }
  return (
    <Link href={'/sign-up' as any} className="inline-flex items-center px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium">
      Get Started
    </Link>
  )
}

export function SignOutButton({
  children,
  redirectUrl = '/sign-in',
  signOutOptions,
}: {
  children?: React.ReactNode
  redirectUrl?: string
  signOutOptions?: { redirectUrl?: string }
  [key: string]: any
}) {
  const router = useRouter()
  const targetUrl = signOutOptions?.redirectUrl || redirectUrl || '/sign-in'
  if (children) {
    return (
      <span onClick={() => router.push(targetUrl as any)} className="contents cursor-pointer">
        {children}
      </span>
    )
  }
  return (
    <Link href={targetUrl as any} className="inline-flex items-center px-3 py-1.5 rounded-md border border-border text-xs font-medium">
      Sign Out
    </Link>
  )
}

export function SignedIn(_props: { children: React.ReactNode }) {
  return null
}

export function SignedOut({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}

export function SignIn(_props: any) {
  return (
    <div className="rounded-xl border border-border bg-card p-6 text-center space-y-4 shadow-sm">
      <h2 className="font-serif text-xl font-normal text-foreground">Authentication Not Configured</h2>
      <p className="text-xs text-muted-foreground">
        Configure <code className="font-mono">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and{' '}
        <code className="font-mono">CLERK_SECRET_KEY</code> to enable Clerk sign-in, or explore the workspace directly.
      </p>
      <Link
        href={'/dashboard' as any}
        className="inline-flex items-center justify-center rounded-md bg-forest px-4 py-2 text-xs font-medium text-white hover:bg-forest/90"
      >
        Open Lifekeeper Dashboard
      </Link>
    </div>
  )
}

export function SignUp(_props: any) {
  return <SignIn />
}
