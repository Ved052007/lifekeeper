import type { Metadata } from 'next'
import { DM_Sans, DM_Serif_Display } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import { ThemeProvider } from '@/components/providers/theme-provider'
import { QueryProvider } from '@/components/providers/query-provider'
import { LoadingProvider } from '@/components/providers/loading-provider'
import { NotificationProvider } from '@/contexts/notification-context'
import { ChunkErrorHandler } from '@/components/error-boundary/chunk-error-handler'
import './globals.css'

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
})

const dmSerifDisplay = DM_Serif_Display({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-dm-serif-display',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: 'Lifekeeper — Your life, organized and understood.',
  description: 'AI-powered personal life administration SaaS for organizing documents, insurance policies, medical records, and estate contracts.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up" afterSignOutUrl="/">
      <html
        lang="en"
        data-scroll-behavior="smooth"
        className={`${dmSans.variable} ${dmSerifDisplay.variable}`}
        suppressHydrationWarning
      >
        <body className="font-sans antialiased" suppressHydrationWarning={true}>
          <ChunkErrorHandler />
          <QueryProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="light"
              enableSystem={true}
              themes={['light', 'dark']}
              disableTransitionOnChange
            >
              <LoadingProvider>
                <NotificationProvider>
                  <div className="min-h-screen bg-background">
                    {children}
                  </div>
                </NotificationProvider>
              </LoadingProvider>
            </ThemeProvider>
          </QueryProvider>
        </body>
      </html>
    </ClerkProvider>
  )
}