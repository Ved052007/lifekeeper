"use client"

import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import {
  ShieldCheck,
  HeartPulse,
  Scale,
  Landmark,
  Users,
  Sparkles,
  Lock,
  ArrowRight,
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
      <section id="vault" className="border-b border-border/80 py-12 sm:py-20 lg:py-24 scroll-mt-16">
        <div className="container grid max-w-7xl items-center gap-10 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1fr)] lg:gap-14">
          <div className="min-w-0 space-y-6">
            <h1 className="max-w-[15ch] font-serif text-4xl font-normal leading-[1.04] tracking-tight sm:text-6xl xl:text-7xl">
              Your life, organized and understood.
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Keep important documents in one place. Review the passage that sets a deadline, then save a reminder you can trace back to the source.
            </p>
            <Button asChild size="lg" className="min-h-11 gap-2 px-6">
              <Link href={{ pathname: "/sign-up" }}>
                Create your vault <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <div id="security" className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-4 text-sm text-muted-foreground scroll-mt-24">
              <span className="flex items-center gap-1.5"><Lock className="size-4" aria-hidden="true" /> Private storage</span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="size-4" aria-hidden="true" /> Workspace access controls</span>
            </div>
          </div>
          <figure id="assistant" className="min-w-0 overflow-hidden rounded-lg border border-border bg-card scroll-mt-24">
            <Image src="/images/evolution/policy-reminder.webp" width={1050} height={700} unoptimized
              loading="eager" fetchPriority="high" alt="A highlighted renewal clause on a sample vehicle policy connects to a calendar card."
              className="block h-auto w-full bg-[#f4f0e8]" />
            <figcaption className="border-t border-border px-4 py-3 text-sm sm:px-5">
              <p className="font-medium">From a vehicle policy to a renewal reminder</p>
              <p className="mt-1 text-muted-foreground">Upload the policy, review its renewal date, and confirm the reminder.</p>
            </figcaption>
          </figure>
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
          </div>
          <div className="pt-8 border-t border-border/60 text-xs text-muted-foreground flex flex-col sm:flex-row items-center justify-between gap-4">
            <p>© 2026 Lifekeeper. All rights reserved. Your life, organized and understood.</p>
            <div className="flex gap-5">
              <a href="#security" className="hover:text-foreground transition-colors">Security</a>
              <a href="#domains" className="hover:text-foreground transition-colors">Domains</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
