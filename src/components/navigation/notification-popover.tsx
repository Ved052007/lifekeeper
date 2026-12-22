"use client"

import { daysToDeadline, deadlineLabel, deadlinePassed } from '@/lib/reminders/calendar';
import * as React from "react"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Bell,
  Clock,
  AlertCircle,
  Inbox,
  ExternalLink,
} from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"
import type { DashboardOverviewResponse } from "@/lib/queries/dashboard-overview"

export interface NotificationItem {
  id: string
  title: string
  message: string
  type: "warning" | "reminder"
  timestamp: string
  link?: string
}

export function NotificationPopover({ upcomingActivity, updatedAt = 0 }: {
  upcomingActivity?: DashboardOverviewResponse['upcomingActivity']; updatedAt?: number;
}) {
  const [open, setOpen] = React.useState(false)
  const [dismissedIds, setDismissedIds] = React.useState<Set<string>>(() => new Set())

  const notifications = React.useMemo<NotificationItem[]>(() => {
    const upcoming = upcomingActivity ?? []
    const nowMs = updatedAt
    return upcoming.slice(0, 6).map((item) => {
      const dueMs = Date.parse(item.dueDate)
      const hasValidDate = !Number.isNaN(dueMs) && nowMs > 0
      const daysRemaining = hasValidDate
        ? daysToDeadline(new Date(dueMs), new Date(nowMs), item.timeZone)
        : null
      const formattedDate = hasValidDate
        ? new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" }).format(deadlineLabel(new Date(dueMs), item.timeZone))
        : "Upcoming"
      const isUrgent =
        item.priority === "HIGH" ||
        item.priority === "URGENT" ||
        (daysRemaining !== null && daysRemaining <= 3)

      const subtitleParts = [
        item.description || item.documentName || item.assetName || item.category.replace(/_/g, " "),
        `Due ${formattedDate}`,
      ].filter(Boolean)

      return {
        id: item.id,
        title: item.title,
        message: subtitleParts.join(" · "),
        type: isUrgent ? "warning" : "reminder",
        timestamp:
          daysRemaining === null
            ? formattedDate
            : deadlinePassed(new Date(dueMs), new Date(nowMs), item.timeZone)
            ? "Overdue"
            : daysRemaining === 0
            ? "Due today"
            : `In ${daysRemaining}d`,
        link: "/reminders",
      }
    })
  }, [upcomingActivity, updatedAt])

  const unreadCount = notifications.filter((n) => !dismissedIds.has(n.id)).length

  const markAllAsRead = () => {
    setDismissedIds(new Set(notifications.map((n) => n.id)))
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-9 text-muted-foreground hover:text-foreground relative cursor-pointer"
          aria-label="Open notifications"
        >
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute top-2 right-2 size-2 rounded-full bg-terracotta ring-2 ring-background" />
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        className="w-80 sm:w-96 p-0 bg-card border-border shadow-dropdown rounded-xl overflow-hidden"
      >
        <div className="p-3.5 px-4 border-b border-border/80 flex items-center justify-between bg-card">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider font-sans">
              Upcoming Alerts
            </h4>
            {unreadCount > 0 ? (
              <Badge variant="terracotta" size="sm" className="h-4 px-1.5 text-[10px]">
                {unreadCount}
              </Badge>
            ) : (
              <span className="text-[11px] text-muted-foreground">Caught up</span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="text-[11px] text-forest hover:underline font-medium cursor-pointer"
            >
              Mark all read
            </button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
          {notifications.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <div className="size-9 rounded-full bg-sage/60 mx-auto flex items-center justify-center text-forest">
                <Inbox className="size-4" />
              </div>
              <p className="text-xs font-semibold text-foreground">All caught up</p>
              <p className="text-[11px] text-muted-foreground">
                Upcoming renewals, bills, and warranty expirations will appear here.
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const isRead = dismissedIds.has(item.id)
              return (
                <div
                  key={item.id}
                  className={cn(
                    "p-3.5 px-4 transition-colors hover:bg-muted/50 flex gap-3 text-left",
                    !isRead && "bg-sage/20"
                  )}
                >
                  <div className="shrink-0 mt-0.5">
                    {item.type === "warning" ? (
                      <AlertCircle className="size-4 text-terracotta" />
                    ) : (
                      <Clock className="size-4 text-forest" />
                    )}
                  </div>
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground leading-tight truncate">
                        {item.title}
                      </p>
                      <span className="text-[10px] text-muted-foreground shrink-0 tabular-nums">
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug">{item.message}</p>
                    {item.link && (
                      <Link
                        href={item.link as any}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 text-[11px] text-forest hover:underline font-medium pt-0.5"
                      >
                        <span>View details</span>
                        <ExternalLink className="size-3" />
                      </Link>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div className="p-2 border-t border-border/80 bg-muted/40 text-center">
          <Link
            href={"/reminders" as any}
            onClick={() => setOpen(false)}
            className="text-[11px] text-muted-foreground hover:text-foreground font-medium transition-colors"
          >
            Manage all reminders & alerts →
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}
