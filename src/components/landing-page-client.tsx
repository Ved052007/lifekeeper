"use client"

import * as React from "react"
import Link from "next/link"
import {
  ShieldCheck,
  HeartPulse,
  Scale,
  Landmark,
  Users,
  Sparkles,
  Lock,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card"

export function LandingPageClient() {
  const domains = [
    {
      title: "Insurance Policies",
      icon: ShieldCheck,
      description: "Auto, homeowners, life, disability, and umbrella coverage. Instant deductible and policy limit extraction.",
      meta: "Auto-renewal alerts",
    },
    {
      title: "Health & Medical",
      icon: HeartPulse,
      description: "Immunizations, lab diagnostics, surgeries, and prescriptions indexed chronologically for your doctors.",
      meta: "Longitudinal record",
    },
    {
      title: "Legal & Estate",
      icon: Scale,
      description: "Wills, powers of attorney, trust deeds, and healthcare directives secured with cryptographic verification.",
      meta: "Beneficiary ready",
    },
    {
      title: "Property & Taxes",
      icon: Landmark,
      description: "Mortgage agreements, property assessments, and historical tax returns organized year-over-year.",
      meta: "Tax-ready exports",
    },
    {
      title: "Family & Vital Records",
      icon: Users,
      description: "Keep passports, birth certificates, marriage certificates, and other vital records in your vault.",
      meta: "Vital records",
    },
    {
      title: "AI Synthesis & Search",
      icon: Sparkles,
      description: "Ask natural questions like 'What is my flood insurance deductible?' or 'When does my passport expire?'.",
      meta: "Grounded citations",
    },
  ]

  return (
    <div className="archive-app min-h-screen bg-background text-foreground selection:bg-sage selection:text-forest">
      <a href="#public-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2">
        Skip to content
      </a>
      {/* Editorial Navigation (Clean 3-Zone Top Bar) */}
      <header className="sticky top-0 z-40 w-full border-b border-border bg-card/85 backdrop-blur-md">
        <div className="container flex min-h-16 flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2">
          <Link href="/" className="group flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <div aria-hidden="true" className="flex size-8 items-center justify-center rounded-md bg-forest text-forest-foreground transition-colors group-hover:bg-forest/90 sm:size-9">
              <span className="font-serif text-xl font-normal tracking-tight">L</span>
            </div>
            <span className="font-serif text-xl font-normal tracking-tight text-foreground sm:text-2xl">
              Lifekeeper
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-muted-foreground" aria-label="Primary">
            <a href="#vault" className="hover:text-foreground transition-colors">Vault Overview</a>
            <a href="#domains" className="hover:text-foreground transition-colors">Life Domains</a>
            <a href="#security" className="hover:text-foreground transition-colors">Security</a>
          </nav>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
            <Button asChild variant="ghost" size="sm" className="px-2 text-xs sm:px-3">
              <Link href={{ pathname: "/sign-in" }}>Sign in</Link>
            </Button>
            <Button asChild variant="forest" size="sm" className="px-2 text-xs sm:px-3">
              <Link href={{ pathname: "/sign-up" }}>Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main id="public-content" tabIndex={-1} className="scroll-mt-16">
      {/* Hero Section */}
      <section className="relative pt-20 pb-16 md:pt-28 md:pb-24 border-b border-border/80">
        <div className="container max-w-5xl text-center space-y-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-forest">
            Personal Life Administration
          </p>

          <h1 className="font-serif text-5xl sm:text-6xl md:text-7xl font-normal tracking-tight text-foreground max-w-4xl mx-auto leading-[1.08]">
            Your life, organized and understood.
          </h1>

          <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto font-sans leading-relaxed">
            A single, secure vault for the documents that define your existence: insurance policies, medical histories, estate plans, and property deeds.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-3">
            <Button asChild variant="forest" size="lg" className="h-11 gap-2 px-6">
              <Link href={{ pathname: "/sign-up" }}>
                <span>Create Personal Vault</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-11 px-6">
              <Link href={{ pathname: "/sign-in" }}>Sign In to Vault</Link>
            </Button>
          </div>

          {/* Vault privacy and review controls */}
          <div id="security" className="pt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-xs text-muted-foreground scroll-mt-24">
            <span className="flex items-center gap-1.5">
              <Lock className="size-3.5 text-forest" />
              Private document storage
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-forest" />
              Workspace access controls
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-forest" />
              Review extracted details
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Vault Preview Section */}
      <section id="vault" className="py-16 md:py-24 border-b border-border/80 bg-card scroll-mt-16">
        <div className="container max-w-5xl space-y-10">
          <div className="text-center space-y-2.5">
            <p className="editorial-tag">The Lifekeeper Vault</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-foreground">
              Built for clarity, permanence, and calm.
            </h2>
            <p className="text-sm text-muted-foreground max-w-lg mx-auto">
              Every document is parsed, organized into semantic life domains, and queryable in seconds.
            </p>
          </div>

          {/* Interactive Vault Frame */}
          <div className="rounded-xl border border-border bg-background shadow-elevated overflow-hidden">
            {/* Header Mockup */}
            <div className="bg-card border-b border-border px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="size-2.5 rounded-full bg-border shrink-0" />
                <span className="size-2.5 rounded-full bg-border shrink-0" />
                <span className="size-2.5 rounded-full bg-border shrink-0" />
                <span className="text-xs font-mono text-muted-foreground ml-2 truncate">
                  vault.lifekeeper.internal/overview
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-forest shrink-0">
                <span className="size-1.5 rounded-full bg-forest" />
                Vault Synced
              </span>
            </div>

            {/* Content Mockup Grid */}
            <div className="p-5 sm:p-7 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-card border border-border shadow-subtle space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Insurance Coverage</span>
                    <ShieldCheck className="size-4 text-forest" />
                  </div>
                  <p className="font-serif text-2xl font-normal text-foreground tabular-nums">$1,250,000</p>
                  <p className="text-[11px] text-muted-foreground">Across 4 active policies</p>
                </div>

                <div className="p-4 rounded-xl bg-card border border-border shadow-subtle space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Next Critical Date</span>
                    <span className="text-[11px] font-medium text-terracotta tabular-nums">In 18 Days</span>
                  </div>
                  <p className="font-serif text-2xl font-normal text-foreground">Auto Policy Renewal</p>
                  <p className="text-[11px] text-muted-foreground">Geico Policy #GE-91024</p>
                </div>

                <div className="p-4 rounded-xl bg-card border border-border shadow-subtle space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Vault Capacity</span>
                    <span className="font-mono text-xs text-forest tabular-nums">24%</span>
                  </div>
                  <p className="font-serif text-2xl font-normal text-foreground tabular-nums">142 Documents</p>
                  <p className="text-[11px] text-muted-foreground">2.4 GB of storage used</p>
                </div>
              </div>

              {/* Sample AI synthesis bubble */}
              <div id="assistant" className="p-4 rounded-xl bg-sage/40 border border-forest/20 flex items-start gap-3">
                <Sparkles className="size-4 text-forest shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-forest">AI Life Synthesis Engine</p>
                  <p className="text-xs text-foreground leading-relaxed">
                    &ldquo;You have dental cleanings scheduled for Oct 24th, your homeowners insurance renewal is due in 38 days, and your passport expires in 7 months. Would you like me to prepare the passport renewal checklist?&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Life Domains Grid Section */}
      <section id="domains" className="py-20 md:py-24 border-b border-border/80 scroll-mt-16">
        <div className="container max-w-5xl space-y-12">
          <div className="text-center space-y-2.5">
            <p className="editorial-tag">Comprehensive Administration</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-foreground">
              Six pillars of personal life administration.
            </h2>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto">
              Never search through shoe boxes, lost emails, or filing cabinets again.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {domains.map((domain) => {
              const Icon = domain.icon
              return (
                <Card
                  key={domain.title}
                  variant="default"
                  className="group flex flex-col justify-between rounded-xl border-border bg-card hover:border-forest/40 transition-colors"
                >
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex size-10 items-center justify-center rounded-lg bg-sage/60 border border-border/60 text-forest">
                        <Icon className="size-5 stroke-[1.75]" />
                      </div>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {domain.meta}
                      </span>
                    </div>
                    <CardTitle serif className="text-xl">{domain.title}</CardTitle>
                    <CardDescription className="pt-1.5 text-xs leading-relaxed">
                      {domain.description}
                    </CardDescription>
                  </CardHeader>
                  <CardFooter className="pt-3 pb-4">
                    <Link
                      href={"/sign-up" as any}
                      className="text-xs text-forest font-medium inline-flex items-center gap-1 hover:underline"
                    >
                      <span>Organize domain</span>
                      <ChevronRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      </main>

      {/* Call to Action Footer */}
      <footer className="py-16 bg-card border-t border-border">
        <div className="container max-w-5xl text-center space-y-6">
          <h2 className="font-serif text-3xl font-normal text-foreground">
            Bring calm to your personal records.
          </h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Start organizing policies, warranties, recurring commitments, and vital records in one private workspace.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild variant="forest" size="lg" className="h-11 gap-2 px-6">
              <Link href={{ pathname: "/sign-up" }}>
                <span>Create Personal Vault</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-11 px-6">
              <Link href="/components-showcase">Design System</Link>
            </Button>
          </div>
          <div className="pt-8 border-t border-border/60 text-xs text-muted-foreground flex flex-col sm:flex-row items-center justify-between gap-4">
            <p>© 2026 Lifekeeper. All rights reserved. Your life, organized and understood.</p>
            <div className="flex gap-5">
              <Link href={"/components-showcase" as any} className="hover:text-foreground transition-colors">Design Foundation</Link>
              <a href="#security" className="hover:text-foreground transition-colors">Security</a>
              <a href="#domains" className="hover:text-foreground transition-colors">Domains</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
