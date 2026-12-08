import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export const clerkArchiveAppearance = {
  variables: {
    colorPrimary: 'hsl(var(--primary))',
    colorPrimaryForeground: 'hsl(var(--primary-foreground))',
    colorBackground: 'hsl(var(--card))',
    colorForeground: 'hsl(var(--foreground))',
    colorMutedForeground: 'hsl(var(--muted-foreground))',
    colorInput: 'hsl(var(--background))',
    colorInputForeground: 'hsl(var(--foreground))',
    borderRadius: '6px',
  },
  elements: {
    rootBox: 'max-w-full',
    cardBox: 'max-w-full border border-border shadow-none',
  },
}

export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="archive-app flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2.5 rounded-md font-serif text-xl">
            <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">L</span>
            Lifekeeper
          </Link>
          <Link href="/" className="inline-flex min-h-10 items-center gap-2 rounded-md text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft size={16} aria-hidden="true" /> Home
          </Link>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-5xl flex-1 content-center items-start gap-7 px-4 py-9 sm:px-8 md:grid-cols-2 md:gap-12 md:py-16">
        <div className="archive-page-heading border-t-2 border-t-primary pt-5 md:mt-4">
          <div className="space-y-3">
            <h1>{title}</h1>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Keep documents, personal records and upcoming deadlines together in your vault.
            </p>
          </div>
        </div>
        <div className="flex min-w-0 justify-center md:justify-start">{children}</div>
      </main>
    </div>
  )
}
