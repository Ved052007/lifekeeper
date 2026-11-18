"use client"

import * as React from "react"
import Link from "next/link"
import {
  FileText,
  ShieldCheck,
  HeartPulse,
  Scale,
  Landmark,
  Users,
  Sparkles,
  Lock,
  ArrowRight,
  CheckCircle2,
  Search,
  Upload,
  Eye,
  SlidersHorizontal,
  FolderLock,
  ChevronRight,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card"

export function LandingPageClient() {
  const domains = [
    {
      title: "Insurance Policies",
      icon: ShieldCheck,
      description: "Auto, homeowners, life, disability, and umbrella coverage. Instant deductible and policy limit extraction.",
      badge: "Auto-renewal alerts",
      badgeVariant: "terracotta" as const,
    },
    {
      title: "Health & Medical",
      icon: HeartPulse,
      description: "Immunizations, lab diagnostics, surgeries, and prescriptions indexed chronologically for your doctors.",
      badge: "Longitudinal record",
      badgeVariant: "sage" as const,
    },
    {
      title: "Legal & Estate",
      icon: Scale,
      description: "Wills, powers of attorney, trust deeds, and healthcare directives secured with cryptographic verification.",
      badge: "Beneficiary access",
      badgeVariant: "forest" as const,
    },
    {
      title: "Property & Taxes",
      icon: Landmark,
      description: "Mortgage agreements, property assessments, and historical tax returns organized year-over-year.",
      badge: "Tax-ready exports",
      badgeVariant: "neutral" as const,
    },
    {
      title: "Family & Vital Records",
      icon: Users,
      description: "Passports, birth certificates, marriage certificates, and Social Security cards stored in encrypted cold storage.",
      badge: "AES-256-GCM",
      badgeVariant: "forest" as const,
    },
    {
      title: "AI Synthesis & Search",
      icon: Sparkles,
      description: "Ask natural questions like 'What is my flood insurance deductible?' or 'When does my passport expire?'.",
      badge: "Semantic RAG",
      badgeVariant: "sage" as const,
    },
  ]

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-sage selection:text-forest">
      {/* Editorial Navigation */}
      <header className="sticky top-0 z-40 w-full border-b border-border bg-[#FFFFFF]/90 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-forest text-white shadow-subtle">
              <span className="font-serif text-xl font-bold tracking-tight">L</span>
            </div>
            <div>
              <span className="font-serif text-2xl font-normal text-foreground tracking-tight">Lifekeeper</span>
              <span className="hidden sm:inline-block ml-2 text-[10px] tracking-widest font-mono uppercase px-2 py-0.5 rounded bg-sage text-sage-foreground border border-border/60">
                Personal Life SaaS
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-muted-foreground">
            <a href="#domains" className="hover:text-foreground transition-colors">Life Domains</a>
            <a href="#security" className="hover:text-foreground transition-colors">Security Architecture</a>
            <a href="#assistant" className="hover:text-foreground transition-colors">AI Assistant</a>
            <Link href={"/components-showcase" as any} className="text-forest font-semibold flex items-center gap-1 hover:underline">
              <span>Design System</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-sage">Showcase</span>
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link href={"/components-showcase" as any}>
              <Button variant="outline" size="sm" className="hidden sm:inline-flex text-xs">
                Design System
              </Button>
            </Link>
            <Link href={"/sign-in" as any}>
              <Button variant="ghost" size="sm" className="text-xs">
                Sign In
              </Button>
            </Link>
            <Link href={"/sign-up" as any}>
              <Button variant="forest" size="sm" className="text-xs">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-20 pb-16 md:pt-28 md:pb-24 border-b border-border/80">
        <div className="container max-w-5xl text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-sage/60 border border-border/80 text-xs text-forest font-medium shadow-subtle">
            <Sparkles className="size-3.5 text-forest" />
            <span>AI-Powered Personal Life Administration</span>
          </div>

          <h1 className="font-serif text-5xl sm:text-6xl md:text-7xl font-normal tracking-tight text-foreground max-w-4xl mx-auto leading-[1.1]">
            Your life, organized and understood.
          </h1>

          <p className="text-muted-foreground text-base sm:text-xl max-w-2xl mx-auto font-sans leading-relaxed">
            A single, secure vault for the documents that define your existence: insurance policies, medical histories, estate plans, and property deeds.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
            <Link href={"/components-showcase" as any}>
              <Button variant="forest" size="lg" className="gap-2">
                <span>Explore Design System Showcase</span>
                <ArrowRight className="size-4" />
              </Button>
            </Link>
            <Link href={"/sign-up" as any}>
              <Button variant="outline" size="lg">
                Create Personal Vault
              </Button>
            </Link>
          </div>

          {/* Cryptographic Trust Indicator */}
          <div className="pt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Lock className="size-3.5 text-forest" />
              AES-256-GCM Authenticated Encryption
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-forest" />
              Strict Multi-Tenant Isolation
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-forest" />
              No Third-Party AI Model Training
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Vault Mockup Section */}
      <section className="py-16 md:py-20 border-b border-border/80 bg-card">
        <div className="container max-w-5xl space-y-8">
          <div className="text-center space-y-2">
            <span className="editorial-tag">The Lifekeeper Vault</span>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-foreground">
              Built for clarity, permanence, and calm.
            </h2>
            <p className="text-sm text-muted-foreground max-w-lg mx-auto">
              Every document is parsed, organized into semantic life domains, and queryable in seconds.
            </p>
          </div>

          {/* Interactive Vault Frame */}
          <div className="rounded-xl border border-border bg-[#F7F6F2] shadow-elevated overflow-hidden">
            {/* Header Mockup */}
            <div className="bg-[#FFFFFF] border-b border-border px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-border" />
                <span className="size-2.5 rounded-full bg-border" />
                <span className="size-2.5 rounded-full bg-border" />
                <span className="text-xs font-mono text-muted-foreground ml-2">vault.lifekeeper.internal/overview</span>
              </div>
              <Badge variant="active" size="sm">Vault Synced</Badge>
            </div>

            {/* Content Mockup Grid */}
            <div className="p-6 md:p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-card border border-border shadow-subtle space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Insurance Coverage</span>
                    <ShieldCheck className="size-4 text-forest" />
                  </div>
                  <p className="font-serif text-2xl font-normal text-foreground">$1,250,000</p>
                  <p className="text-[11px] text-muted-foreground">Across 4 active policies</p>
                </div>

                <div className="p-4 rounded-lg bg-card border border-border shadow-subtle space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Next Critical Date</span>
                    <Badge variant="terracotta" size="sm">In 18 Days</Badge>
                  </div>
                  <p className="font-serif text-2xl font-normal text-foreground">Auto Policy Renewal</p>
                  <p className="text-[11px] text-muted-foreground">Geico Policy #GE-91024</p>
                </div>

                <div className="p-4 rounded-lg bg-card border border-border shadow-subtle space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Vault Capacity</span>
                    <span className="font-mono text-xs text-forest">24%</span>
                  </div>
                  <p className="font-serif text-2xl font-normal text-foreground">142 Documents</p>
                  <p className="text-[11px] text-muted-foreground">2.4 GB encrypted storage</p>
                </div>
              </div>

              {/* Sample AI synthesis bubble */}
              <div className="p-4 rounded-lg bg-sage/50 border border-border/80 flex items-start gap-3">
                <Sparkles className="size-5 text-forest shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-forest">AI Life Synthesis Engine</p>
                  <p className="text-xs text-foreground leading-relaxed">
                    &quot;You have dental cleanings scheduled for Oct 24th, your homeowners insurance renewal is due in 38 days, and your passport expires in 7 months. Would you like me to prepare the passport renewal checklist?&quot;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Life Domains Grid Section */}
      <section id="domains" className="py-20 border-b border-border/80">
        <div className="container max-w-5xl space-y-12">
          <div className="text-center space-y-3">
            <span className="editorial-tag">Comprehensive Administration</span>
            <h2 className="font-serif text-4xl font-normal text-foreground">
              Six pillars of personal life administration.
            </h2>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto">
              Never search through shoe boxes, lost emails, or filing cabinets again.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {domains.map((domain) => {
              const Icon = domain.icon
              return (
                <Card key={domain.title} variant="default" className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex size-10 items-center justify-center rounded-lg bg-sage/60 border border-border/60 text-forest">
                        <Icon className="size-5 stroke-[1.75]" />
                      </div>
                      <Badge variant={domain.badgeVariant} size="sm">
                        {domain.badge}
                      </Badge>
                    </div>
                    <CardTitle serif>{domain.title}</CardTitle>
                    <CardDescription className="pt-2">
                      {domain.description}
                    </CardDescription>
                  </CardHeader>
                  <CardFooter>
                    <span className="text-xs text-forest font-medium flex items-center gap-1 group-hover:underline">
                      <span>Explore domain</span>
                      <ChevronRight className="size-3" />
                    </span>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* Call to Action Footer */}
      <footer className="py-16 bg-[#FFFFFF] border-t border-border">
        <div className="container max-w-5xl text-center space-y-6">
          <h2 className="font-serif text-3xl font-normal text-foreground">
            Experience the design system.
          </h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Inspect all components, tokens, dialogs, buttons, tables, and states in our interactive showcase.
          </p>
          <div className="flex justify-center gap-4">
            <Link href={"/components-showcase" as any}>
              <Button variant="forest" size="lg" className="gap-2">
                <span>Open Component Showcase</span>
                <ArrowRight className="size-4" />
              </Button>
            </Link>
          </div>
          <div className="pt-8 border-t border-border/60 text-xs text-muted-foreground flex flex-col sm:flex-row items-center justify-between gap-4">
            <p>© 2026 Lifekeeper. All rights reserved. Your life, organized and understood.</p>
            <div className="flex gap-4">
              <Link href={"/components-showcase" as any} className="hover:underline">Design Foundation</Link>
              <a href="#security" className="hover:underline">Security</a>
              <a href="#domains" className="hover:underline">Domains</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
