"use client"

import * as React from "react"
import Link from "next/link"
import {
  Sparkles,
  AlertCircle,
  ShieldAlert,
  Clock,
  ArrowRight,
  ShieldCheck,
  CreditCard,
  Receipt,
  CheckCircle2,
} from "lucide-react"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { cn } from "@/lib/utils"

export interface InsightItem {
  id: string
  type: "warranty" | "subscription" | "payment" | "coverage" | "security"
  title: string
  description: string
  priority: "high" | "medium" | "info"
  actionLabel?: string
  actionHref?: string
  dueDate?: string
}

export interface AiInsightsProps {
  insights?: InsightItem[]
  loading?: boolean
  onUploadClick?: () => void
}

export function AiInsights({
  insights = [],
  loading = false,
  onUploadClick,
}: AiInsightsProps) {
  const getTypeBadge = (type: string) => {
    switch (type) {
      case "warranty":
        return { label: "Warranty Notice", variant: "terracotta" as const, icon: Clock }
      case "subscription":
        return { label: "Subscription Renewal", variant: "sage" as const, icon: CreditCard }
      case "payment":
        return { label: "Payment Deadline", variant: "terracotta" as const, icon: Receipt }
      case "coverage":
        return { label: "Coverage Priority", variant: "forest" as const, icon: ShieldAlert }
      default:
        return { label: "Vault Security", variant: "sage" as const, icon: ShieldCheck }
    }
  }

  return (
    <Card className="border-border bg-[#FFFFFF] shadow-subtle rounded-xl flex flex-col h-full">
      <CardHeader className="p-5 pb-3 border-b border-border/80 flex flex-row items-center justify-between space-y-0">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="font-serif text-xl sm:text-2xl font-normal text-foreground flex items-center gap-2">
              <span>AI Vault Insights</span>
            </CardTitle>
            <Badge variant="sage" size="sm" className="gap-1 text-[10px] text-forest font-medium">
              <Sparkles className="size-3 text-forest" />
              <span>Synthesized</span>
            </Badge>
          </div>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            Automated intelligence derived from verified documents & deadlines.
          </CardDescription>
        </div>

        <Link href="/chat">
          <Button variant="ghost" size="sm" className="text-xs h-8 text-forest hover:text-forest/80 gap-1.5 cursor-pointer">
            <Sparkles className="size-3.5" />
            <span>Ask Assistant</span>
          </Button>
        </Link>
      </CardHeader>

      <CardContent className="p-5 flex-1 flex flex-col justify-center">
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="p-4 rounded-lg border border-border/60 space-y-2">
                <Skeleton className="h-4 w-32 bg-border/60" />
                <Skeleton className="h-3 w-full bg-border/60" />
                <Skeleton className="h-3 w-3/4 bg-border/60" />
              </div>
            ))}
          </div>
        ) : insights.length === 0 ? (
          <div className="py-6">
            <EmptyState
              icon={Sparkles}
              title="AI Analysis Engine Standing By"
              description="No alerts or risks detected. Once you deposit life documents, Lifekeeper's AI will scan for approaching warranty expirations, rate increases, and renewal windows."
              action={{
                label: "Deposit Document to Analyze",
                onClick: onUploadClick || (() => {}),
              }}
              variant="muted"
              className="p-6"
            />
          </div>
        ) : (
          <div className="space-y-3">
            {insights.map((insight) => {
              const typeConfig = getTypeBadge(insight.type)
              const TypeIcon = typeConfig.icon
              const isUrgent = insight.priority === "high"

              return (
                <div
                  key={insight.id}
                  className={cn(
                    "p-4 rounded-xl border transition-all text-left",
                    isUrgent
                      ? "bg-terracotta/5 border-terracotta/30"
                      : "bg-[#F7F6F2]/60 border-border/80 hover:bg-[#F7F6F2]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <Badge variant={typeConfig.variant} size="sm" className="gap-1 text-[10px]">
                      <TypeIcon className="size-3" />
                      <span>{typeConfig.label}</span>
                    </Badge>
                    {isUrgent && (
                      <span className="text-[10px] font-semibold text-terracotta tracking-wide uppercase font-mono">
                        Action Recommended
                      </span>
                    )}
                  </div>

                  <h4 className="text-xs font-semibold text-foreground mb-1 leading-snug">
                    {insight.title}
                  </h4>

                  <p className="text-[11px] text-muted-foreground leading-relaxed mb-3">
                    {insight.description}
                  </p>

                  {insight.actionHref && (
                    <Link
                      href={insight.actionHref as any}
                      className={cn(
                        "inline-flex items-center gap-1.5 text-xs font-semibold hover:underline",
                        isUrgent ? "text-terracotta" : "text-forest"
                      )}
                    >
                      <span>{insight.actionLabel || "Review Item"}</span>
                      <ArrowRight className="size-3" />
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
