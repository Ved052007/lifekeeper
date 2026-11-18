"use client"

import * as React from "react"
import { LifekeeperShell } from "@/components/layout/lifekeeper-shell"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/empty-state"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
  BellRing,
  Clock,
  Plus,
  CheckCircle2,
  Calendar,
  ShieldCheck,
  AlertCircle,
} from "lucide-react"

export default function RemindersPage() {
  const [activeTab, setActiveTab] = React.useState("upcoming")

  return (
    <LifekeeperShell breadcrumbs={["Lifekeeper", "Reminders & Deadlines"]}>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="sage" size="sm" className="text-[10px]">LIFECYCLE ALERTS</Badge>
              <Badge variant="forest" size="sm" className="text-[10px]">Zero Missed Deadlines</Badge>
            </div>
            <h1 className="font-serif text-3xl font-normal text-foreground">
              Reminders & Milestones
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Automated notifications for passport renewals, policy expirations, tax deadlines, and routine health screenings.
            </p>
          </div>

          <Button
            variant="forest"
            size="sm"
            onClick={() => {
              window.location.href = "/documents?category=INSURANCE"
            }}
            className="gap-1.5 h-9 text-xs self-start sm:self-auto cursor-pointer shadow-subtle"
          >
            <Plus className="size-4" />
            <span>Deposit Policy for Alerts</span>
          </Button>
        </div>

        {/* Status Filter Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList variant="underline" className="w-full justify-start border-b border-border">
            <TabsTrigger value="upcoming" variant="underline" className="text-xs">
              Upcoming Deadlines (0)
            </TabsTrigger>
            <TabsTrigger value="completed" variant="underline" className="text-xs">
              Completed (0)
            </TabsTrigger>
            <TabsTrigger value="dismissed" variant="underline" className="text-xs">
              Archived (0)
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming">
            <Card className="border-border bg-[#FFFFFF] shadow-subtle rounded-xl">
              <CardContent className="p-8">
                <EmptyState
                  icon={BellRing}
                  title="No Pending Deadlines"
                  description="Your life schedule is current with zero upcoming deadlines. As you deposit insurance documents or warranties, Lifekeeper extracts expiration dates and queues alerts here."
                  action={{
                    label: "Deposit Policy / Warranty for Alerts",
                    onClick: () => {
                      window.location.href = "/documents?category=INSURANCE"
                    },
                  }}
                  variant="muted"
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="completed">
            <Card className="border-border bg-[#FFFFFF] shadow-subtle rounded-xl">
              <CardContent className="p-8">
                <EmptyState
                  icon={CheckCircle2}
                  title="No Completed Reminders"
                  description="Milestones and deadlines marked as resolved will be archived here for historical reference."
                  variant="muted"
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="dismissed">
            <Card className="border-border bg-[#FFFFFF] shadow-subtle rounded-xl">
              <CardContent className="p-8">
                <EmptyState
                  icon={Clock}
                  title="No Archived Items"
                  description="Dismissed or expired alerts will appear here."
                  variant="muted"
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </LifekeeperShell>
  )
}
