"use client"

import * as React from "react"
import Link from "next/link"
import {
  FileText,
  CreditCard,
  Receipt,
  Clock,
  BellRing,
  ArrowRight,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export interface OverviewStatsData {
  totalDocuments: number
  activeSubscriptions: number
  upcomingPayments: number
  upcomingPaymentsAmount: string
  expiringWarranties: number
  pendingReminders: number
}

export interface DashboardStatsProps {
  stats?: OverviewStatsData
  loading?: boolean
}

export function DashboardStats({
  stats,
  loading = false,
}: DashboardStatsProps) {
  const cards = [
    {
      id: "stat-docs",
      label: "Total Documents",
      value: stats?.totalDocuments ?? 0,
      formattedValue: (stats?.totalDocuments ?? 0).toString(),
      subtext: (stats?.totalDocuments ?? 0) === 0 ? "Vault awaiting deposit" : "Stored & encrypted",
      icon: FileText,
      href: "/documents",
      accent: "forest",
    },
    {
      id: "stat-subs",
      label: "Active Subscriptions",
      value: stats?.activeSubscriptions ?? 0,
      formattedValue: (stats?.activeSubscriptions ?? 0).toString(),
      subtext: (stats?.activeSubscriptions ?? 0) === 0 ? "No active plans tracked" : "Recurring services",
      icon: CreditCard,
      href: "/subscriptions",
      accent: "forest",
    },
    {
      id: "stat-payments",
      label: "Upcoming Payments",
      value: stats?.upcomingPayments ?? 0,
      formattedValue: stats?.upcomingPaymentsAmount || "$0.00",
      subtext: (stats?.upcomingPayments ?? 0) === 0 ? "Zero pending bills" : `${stats?.upcomingPayments} payment(s) pending`,
      icon: Receipt,
      href: "/subscriptions",
      accent: (stats?.upcomingPayments ?? 0) > 0 ? "terracotta" : "forest",
    },
    {
      id: "stat-warranties",
      label: "Expiring Warranties",
      value: stats?.expiringWarranties ?? 0,
      formattedValue: (stats?.expiringWarranties ?? 0).toString(),
      subtext: (stats?.expiringWarranties ?? 0) === 0 ? "No expiring coverage" : "Review coverage dates",
      icon: Clock,
      href: "/documents?category=RECEIPTS_WARRANTIES",
      accent: (stats?.expiringWarranties ?? 0) > 0 ? "terracotta" : "forest",
    },
    {
      id: "stat-reminders",
      label: "Pending Reminders",
      value: stats?.pendingReminders ?? 0,
      formattedValue: (stats?.pendingReminders ?? 0).toString(),
      subtext: (stats?.pendingReminders ?? 0) === 0 ? "Zero overdue tasks" : "Action required",
      icon: BellRing,
      href: "/reminders",
      accent: (stats?.pendingReminders ?? 0) > 0 ? "terracotta" : "forest",
    },
  ]

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
      {cards.map((card) => {
        const Icon = card.icon
        const isTerracotta = card.accent === "terracotta" && card.value > 0

        return (
          <Link
            key={card.id}
            href={card.href as any}
            className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-forest rounded-xl"
          >
            <Card className="h-full border-border bg-[#FFFFFF] transition-all duration-200 hover:border-forest/50 hover:shadow-subtle cursor-pointer">
              <CardContent className="p-4 sm:p-5 flex flex-col justify-between h-full space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider font-sans truncate">
                    {card.label}
                  </span>
                  <div
                    className={cn(
                      "size-7 rounded-md flex items-center justify-center shrink-0 transition-colors",
                      isTerracotta
                        ? "bg-terracotta/15 text-terracotta"
                        : "bg-sage/70 text-forest group-hover:bg-sage"
                    )}
                  >
                    <Icon className="size-3.5" />
                  </div>
                </div>

                <div>
                  {loading ? (
                    <Skeleton className="h-8 w-16 mb-1 bg-border/60" />
                  ) : (
                    <div className="font-serif text-2xl sm:text-3xl font-normal text-foreground tracking-tight leading-none">
                      {card.formattedValue}
                    </div>
                  )}

                  {loading ? (
                    <Skeleton className="h-3 w-24 mt-2 bg-border/60" />
                  ) : (
                    <p className="text-[11px] text-muted-foreground mt-1.5 truncate">
                      {card.subtext}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground group-hover:text-forest transition-colors">
                  <span className="font-medium">View details</span>
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              </CardContent>
            </Card>
          </Link>
        )
      })}
    </div>
  )
}
