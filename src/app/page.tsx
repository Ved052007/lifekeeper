import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { LandingPageClient } from '@/components/landing-page-client'
import type { Metadata } from 'next'

// Cache the landing page for 5 minutes
export const revalidate = 300

export const metadata: Metadata = {
  title: 'Lifekeeper — Your life, organized and understood.',
  description:
    'A single, secure personal life administration vault for insurance policies, medical histories, estate plans, property deeds, receipts, and recurring obligations.',
  keywords: [
    'Lifekeeper',
    'personal document vault',
    'life administration platform',
    'private document storage',
    'insurance policy tracker',
    'estate planning vault',
    'medical records organizer',
    'warranty tracker',
    'renewal reminders',
    'personal knowledge vault',
  ],
  authors: [{ name: 'Lifekeeper' }],
  creator: 'Lifekeeper',
  publisher: 'Lifekeeper',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://lifekeeper.app',
    title: 'Lifekeeper — Your life, organized and understood.',
    description:
      'Store, organize, and query policies, deeds, health records, and warranties in your personal vault.',
    siteName: 'Lifekeeper',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Lifekeeper — Personal Life Administration Vault',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Lifekeeper — Your life, organized and understood.',
    description:
      'A personal vault for your policies, health records, property deeds, and important deadlines.',
    images: ['/og-image.png'],
  },
  alternates: {
    canonical: 'https://lifekeeper.app',
  },
}

export default async function HomePage() {
  const { userId } = await auth()

  // If user is authenticated, redirect to dashboard
  if (userId) {
    redirect('/dashboard')
  }

  return <LandingPageClient />
}
