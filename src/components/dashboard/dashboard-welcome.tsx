"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  PlusCircle,
  Sparkles,
  Calendar,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react"

export interface DashboardWelcomeProps {
  greeting?: string
  userName?: string
  pendingCount?: number
  totalDocuments?: number
  onUploadClick?: () => void
}

export function DashboardWelcome({
  greeting = "Welcome back",
  userName = "there",
  pendingCount = 0,
  totalDocuments = 0,
  onUploadClick,
}: DashboardWelcomeProps) {
  // Current date formatted in editorial style
  const formattedDate = React.useMemo(() => {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(new Date())
  }, [])

  const prioritySummary = React.useMemo(() => {
    if (pendingCount > 0) {
      return `You have ${pendingCount} upcoming priority item${pendingCount > 1 ? "s" : ""} requiring attention this month.`
    }
    if (totalDocuments > 0) {
      return `All ${totalDocuments} life document${totalDocuments > 1 ? "s" : ""} in your vault are fully indexed and up to date.`
    }
    return "Your personal vault is active. Deposit your insurance, deeds, or medical records to track renewals automatically."
  }, [pendingCount, totalDocuments])

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-[#FFFFFF] p-6 sm:p-8 shadow-subtle">
      {/* Subtle organic accent in background */}
      <div className="absolute top-0 right-0 -mr-16 -mt-16 size-64 rounded-full bg-sage/20 pointer-events-none blur-3xl" />

      <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="sage" size="sm" className="gap-1 text-[11px] font-sans font-medium">
              <Calendar className="size-3 text-forest" />
              <span>{formattedDate}</span>
            </Badge>
            <Badge variant="forest" size="sm" className="text-[11px] font-sans font-medium">
              Vault Status: Protected
            </Badge>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-foreground tracking-tight leading-tight">
            {greeting}
          </h1>

          <p className="text-sm text-muted-foreground leading-relaxed font-sans">
            {prioritySummary}
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="forest"
            size="default"
            onClick={onUploadClick}
            className="gap-2 h-10 px-4 text-xs font-medium shadow-subtle cursor-pointer"
          >
            <PlusCircle className="size-4" />
            <span>Store New Document</span>
          </Button>

          <Link href="/chat">
            <Button
              variant="outline"
              size="default"
              className="gap-2 h-10 px-4 text-xs font-medium border-border bg-card hover:bg-sage/40 hover:text-forest transition-colors cursor-pointer"
            >
              <Sparkles className="size-3.5 text-forest" />
              <span>Ask Assistant</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
