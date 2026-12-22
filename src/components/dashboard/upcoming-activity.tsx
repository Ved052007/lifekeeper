"use client"

import { daysToDeadline, deadlineLabel, deadlinePassed } from '@/lib/reminders/calendar';
import * as React from "react"
import Link from "next/link"
import {
  CalendarClock,
  Clock,
  ShieldCheck,
  Landmark,
  HeartPulse,
  Receipt,
  Plus,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
} from "lucide-react"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { cn } from "@/lib/utils"

export interface UpcomingActivityItem {
  id: string
  title: string
  description?: string
  category: string
  dueDate: string
  timeZone?: string | null
  priority?: string
  status?: string
  documentName?: string | null
  assetName?: string | null
}

export interface UpcomingActivityProps {
  items?: UpcomingActivityItem[]
  loading?: boolean
  onAddReminderClick?: () => void
}

export function UpcomingActivity({
  items = [],
  loading = false,
  onAddReminderClick,
}: UpcomingActivityProps) {
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "INSURANCE":
        return ShieldCheck
      case "TAXES_FINANCE":
        return Landmark
      case "HEALTH_MEDICAL":
        return HeartPulse
      case "RECEIPTS_WARRANTIES":
        return Receipt
      default:
        return CalendarClock
    }
  }

  const formatDueDiff = (dateStr: string, timeZone?: string | null) => {
    const due = new Date(dateStr)
    const now = new Date()
    const diffDays = daysToDeadline(due, now, timeZone)

    if (diffDays === 0 && deadlinePassed(due, now, timeZone)) return { label: "Overdue", isUrgent: true }
    if (diffDays < 0) return { label: `${Math.abs(diffDays)}d overdue`, isUrgent: true }
    if (diffDays === 0) return { label: "Due today", isUrgent: true }
    if (diffDays === 1) return { label: "Due tomorrow", isUrgent: true }
    if (diffDays <= 7) return { label: `Due in ${diffDays}d`, isUrgent: true }
    return { label: `In ${diffDays}d`, isUrgent: false }
  }

  return (
    <Card className="border-border bg-card shadow-none rounded-lg flex flex-col h-full">
      <CardHeader className="p-5 pb-3.5 border-b border-border/80 flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div>
          <div className="flex items-baseline gap-2.5">
            <CardTitle className="font-serif text-xl sm:text-2xl font-normal text-foreground">
              Upcoming Activity
            </CardTitle>
            {items.length > 0 && (
              <span className="text-xs font-medium text-terracotta tabular-nums">
                {items.length} pending
              </span>
            )}
          </div>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            Renewals, payments, expiration dates &amp; appointments.
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <Button asChild variant="ghost" size="sm" className="text-xs h-8 text-forest hover:text-forest/80 cursor-pointer">
              <Link href="/reminders">
                View all
              </Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 border-border bg-card text-xs hover:bg-sage/40 hover:text-forest">
            <Link href="/reminders" aria-label="Add reminder">
              <Plus className="size-3.5 text-forest" aria-hidden="true" />
              <span>Add</span>
            </Link>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-5 flex-1 flex flex-col justify-center">
        {loading ? (
          <div role="status" className="space-y-3">
            <span className="sr-only">Loading upcoming activity</span>
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-border/60">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-8 rounded-md bg-border/60" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3 w-40 bg-border/60" />
                    <Skeleton className="h-2.5 w-24 bg-border/60" />
                  </div>
                </div>
                <Skeleton className="h-5 w-16 rounded-full bg-border/60" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-6">
            <EmptyState
              icon={CalendarClock}
              title="No Upcoming Deadlines"
              description="Your schedule is clear. As you upload life policies, tax documents, or warranties, Lifekeeper will extract deadlines and list them here."
              action={{
                label: "Schedule First Reminder",
                onClick: () => {
                  if (onAddReminderClick) {
                    onAddReminderClick()
                  } else {
                    window.location.href = "/reminders"
                  }
                },
              }}
              variant="muted"
              className="p-6"
            />
          </div>
        ) : (
          <div className="divide-y divide-border/60 -mx-5 -my-2">
            {items.map((item) => {
              const Icon = getCategoryIcon(item.category)
              const diff = formatDueDiff(item.dueDate, item.timeZone)
              const formattedDate = deadlineLabel(new Date(item.dueDate), item.timeZone).toLocaleDateString("en-US", {
                timeZone: 'UTC',
                month: "short",
                day: "numeric",
                year: "numeric",
              })

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 px-5 hover:bg-muted/40 transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <div className="size-8 rounded-lg bg-sage/60 border border-border/60 flex items-center justify-center text-forest shrink-0 group-hover:bg-sage">
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate group-hover:text-forest transition-colors">
                        {item.title}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-muted-foreground">
                        <span>{formattedDate}</span>
                        {item.documentName && (
                          <>
                            <span aria-hidden="true">•</span>
                            <span className="max-w-[140px] truncate">{item.documentName}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={diff.isUrgent ? "terracotta" : "sage"}
                      size="sm"
                      className="text-[10px] font-mono px-2 py-0.5"
                    >
                      {diff.label}
                    </Badge>
                    <Link
                      href="/reminders"
                      aria-label={`View reminders for ${item.title}`}
                      className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
