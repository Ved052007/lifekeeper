"use client"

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
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertCircle,
  Inbox,
  ExternalLink,
} from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"

export interface NotificationItem {
  id: string
  title: string
  message: string
  type: "info" | "warning" | "success" | "reminder"
  timestamp: string
  read: boolean
  link?: string
}

export function NotificationPopover() {
  const [open, setOpen] = React.useState(false)
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([
    {
      id: "notif-system",
      title: "AES-256-GCM Vault Active",
      message: "End-to-end encryption authenticated for all life records.",
      type: "success",
      timestamp: "Just now",
      read: false,
    },
  ])

  const unreadCount = notifications.filter((n) => !n.read).length

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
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
            <span className="absolute top-2 right-2 size-2 rounded-full bg-terracotta ring-2 ring-background animate-pulse" />
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        className="w-80 sm:w-96 p-0 bg-card border-border shadow-dropdown rounded-xl overflow-hidden"
      >
        <div className="p-3.5 px-4 border-b border-border/80 flex items-center justify-between bg-[#FFFFFF]">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider font-sans">
              Notifications
            </h4>
            {unreadCount > 0 ? (
              <Badge variant="terracotta" size="sm" className="h-4 px-1.5 text-[10px]">
                {unreadCount} new
              </Badge>
            ) : (
              <Badge variant="neutral" size="sm" className="h-4 px-1.5 text-[10px]">
                Up to date
              </Badge>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="text-[11px] text-forest hover:underline font-medium cursor-pointer"
            >
              Mark all as read
            </button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
          {notifications.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <div className="size-9 rounded-full bg-sage/60 mx-auto flex items-center justify-center text-forest">
                <Inbox className="size-4" />
              </div>
              <p className="text-xs font-semibold text-foreground">No new alerts</p>
              <p className="text-[11px] text-muted-foreground">
                All policies, warranties, and renewal reminders are synchronized.
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "p-3.5 px-4 transition-colors hover:bg-muted/50 flex gap-3 text-left",
                  !item.read && "bg-sage/20"
                )}
              >
                <div className="shrink-0 mt-0.5">
                  {item.type === "success" && <ShieldCheck className="size-4 text-forest" />}
                  {item.type === "warning" && <AlertCircle className="size-4 text-terracotta" />}
                  {item.type === "reminder" && <Clock className="size-4 text-forest" />}
                  {item.type === "info" && <CheckCircle2 className="size-4 text-muted-foreground" />}
                </div>
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-foreground leading-tight">{item.title}</p>
                    <span className="text-[10px] text-muted-foreground">{item.timestamp}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-snug">{item.message}</p>
                  {item.link && (
                    <Link
                      href={item.link as any}
                      onClick={() => setOpen(false)}
                      className="inline-flex items-center gap-1 text-[11px] text-forest hover:underline font-medium pt-1"
                    >
                      <span>View details</span>
                      <ExternalLink className="size-3" />
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-2 border-t border-border/80 bg-[#F7F6F2]/60 text-center">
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
