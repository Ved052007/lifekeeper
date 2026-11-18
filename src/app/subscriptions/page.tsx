"use client"

import * as React from "react"
import { LifekeeperShell } from "@/components/layout/lifekeeper-shell"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/empty-state"
import { CreditCard, Plus, Receipt, RefreshCw, Calendar, ArrowUpRight } from "lucide-react"

export default function SubscriptionsPage() {
  return (
    <LifekeeperShell breadcrumbs={["Lifekeeper", "Subscriptions & Recurring"]}>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="sage" size="sm" className="text-[10px]">BILLING & SERVICES</Badge>
              <Badge variant="forest" size="sm" className="text-[10px]">Vault Active</Badge>
            </div>
            <h1 className="font-serif text-3xl font-normal text-foreground">
              Subscriptions & Recurring Payments
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Track software services, home utilities, insurance premiums, and membership renewal cycles.
            </p>
          </div>

          <Button
            variant="forest"
            size="sm"
            onClick={() => {
              window.location.href = "/documents?category=RECEIPTS_WARRANTIES"
            }}
            className="gap-1.5 h-9 text-xs self-start sm:self-auto cursor-pointer shadow-subtle"
          >
            <Plus className="size-4" />
            <span>Deposit Subscription Invoice</span>
          </Button>
        </div>

        {/* Overview Banner */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-border bg-[#FFFFFF] shadow-subtle">
            <CardContent className="p-5">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Active Services</span>
              <div className="font-serif text-3xl font-normal text-foreground mt-2 leading-none">0</div>
              <p className="text-[11px] text-muted-foreground mt-1.5">No recurring subscriptions tracked</p>
            </CardContent>
          </Card>
          <Card className="border-border bg-[#FFFFFF] shadow-subtle">
            <CardContent className="p-5">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Estimated Monthly</span>
              <div className="font-serif text-3xl font-normal text-foreground mt-2 leading-none">$0.00</div>
              <p className="text-[11px] text-muted-foreground mt-1.5">Monthly recurring commitment</p>
            </CardContent>
          </Card>
          <Card className="border-border bg-[#FFFFFF] shadow-subtle">
            <CardContent className="p-5">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Upcoming Renewals (30d)</span>
              <div className="font-serif text-3xl font-normal text-foreground mt-2 leading-none">0</div>
              <p className="text-[11px] text-muted-foreground mt-1.5">Zero upcoming billing charges</p>
            </CardContent>
          </Card>
        </div>

        {/* Main List / Empty State */}
        <Card className="border-border bg-[#FFFFFF] shadow-subtle rounded-xl">
          <CardHeader className="p-5 border-b border-border/80">
            <CardTitle className="font-serif text-xl font-normal text-foreground">
              Active Recurring Services
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              All ongoing subscriptions, memberships, and automated monthly payments.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-8">
            <EmptyState
              icon={CreditCard}
              title="No Subscriptions Tracked Yet"
              description="Keep tabs on Netflix, Spotify, gym memberships, cloud storage, and utility autopays. Lifekeeper alerts you before rate increases or surprise renewals."
              action={{
                label: "Deposit First Invoice / Contract",
                onClick: () => {
                  window.location.href = "/documents?category=RECEIPTS_WARRANTIES"
                },
              }}
              variant="muted"
            />
          </CardContent>
        </Card>
      </div>
    </LifekeeperShell>
  )
}
