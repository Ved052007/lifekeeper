'use client'

import React from 'react'
import { usePathname } from 'next/navigation'
import { LifekeeperShell } from './lifekeeper-shell'

interface AppLayoutProps {
  children: React.ReactNode
  showNavigation?: boolean
}

export function AppLayout({ children, showNavigation = true }: AppLayoutProps) {
  const pathname = usePathname()

  if (!showNavigation) {
    return (
      <div className="min-h-screen bg-background">
        <main className="flex-1">
          <div className="container py-6">
            {children}
          </div>
        </main>
      </div>
    )
  }

  // Generate dynamic breadcrumbs based on active route
  const getBreadcrumbs = () => {
    if (pathname.startsWith('/dashboard') || pathname === '/') {
      return ['Lifekeeper', 'Overview']
    }
    if (pathname.startsWith('/documents')) {
      return ['Lifekeeper', 'Documents']
    }
    if (pathname.startsWith('/records')) {
      return ['Lifekeeper', 'Records & Assets']
    }
    if (pathname.startsWith('/subscriptions') || pathname.startsWith('/billing')) {
      return ['Lifekeeper', 'Subscriptions & Billing']
    }
    if (pathname.startsWith('/reminders')) {
      return ['Lifekeeper', 'Reminders & Deadlines']
    }
    if (pathname.startsWith('/chat')) {
      return ['Lifekeeper', 'AI Assistant']
    }
    if (pathname.startsWith('/settings')) {
      return ['Lifekeeper', 'Settings & Access']
    }
    if (pathname.startsWith('/logs')) {
      return ['Lifekeeper', 'Activity Logs']
    }
    return ['Lifekeeper', 'Vault']
  }

  return (
    <LifekeeperShell breadcrumbs={getBreadcrumbs()}>
      {children}
    </LifekeeperShell>
  )
}
