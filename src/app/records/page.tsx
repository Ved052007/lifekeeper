"use client"

import * as React from "react"
import { LifekeeperShell } from "@/components/layout/lifekeeper-shell"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/empty-state"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
  ShieldCheck,
  Users,
  Car,
  Home,
  FileText,
  Plus,
  Landmark,
  HeartPulse,
} from "lucide-react"

export default function RecordsPage() {
  const [activeTab, setActiveTab] = React.useState("vital")

  return (
    <LifekeeperShell breadcrumbs={["Lifekeeper", "Records & Assets"]}>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="sage" size="sm" className="text-[10px]">VAULT RECORDS</Badge>
              <Badge variant="forest" size="sm" className="text-[10px]">AES-256-GCM</Badge>
            </div>
            <h1 className="font-serif text-3xl font-normal text-foreground">
              Life Records & Assets
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Structured vital identity records, household members, real property, and tangible life assets.
            </p>
          </div>

          <Button
            variant="forest"
            size="sm"
            onClick={() => {
              window.location.href = "/documents?category=PROPERTY_VEHICLE"
            }}
            className="gap-1.5 h-9 text-xs self-start sm:self-auto cursor-pointer shadow-subtle"
          >
            <Plus className="size-4" />
            <span>Deposit Asset Document</span>
          </Button>
        </div>

        {/* Section Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList variant="underline" className="w-full justify-start border-b border-border">
            <TabsTrigger value="vital" variant="underline" className="text-xs">
              Vital Identity Records
            </TabsTrigger>
            <TabsTrigger value="property" variant="underline" className="text-xs">
              Property & Vehicles
            </TabsTrigger>
            <TabsTrigger value="family" variant="underline" className="text-xs">
              Household & Emergency Contacts
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: Vital Identity */}
          <TabsContent value="vital" className="space-y-4">
            <Card className="border-border bg-[#FFFFFF] shadow-subtle rounded-xl">
              <CardContent className="p-8">
                <EmptyState
                  icon={ShieldCheck}
                  title="No Vital Identity Records Added"
                  description="Store encrypted passport numbers, social security records, and certified vital certificates for you and your family. Protected with zero-knowledge encryption."
                  action={{
                    label: "Deposit Identity Document",
                    onClick: () => {
                      window.location.href = "/documents?category=FAMILY_IDENTITY"
                    },
                  }}
                  variant="muted"
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: Property & Vehicles */}
          <TabsContent value="property" className="space-y-4">
            <Card className="border-border bg-[#FFFFFF] shadow-subtle rounded-xl">
              <CardContent className="p-8">
                <EmptyState
                  icon={Home}
                  title="No Physical or Property Assets Registered"
                  description="Register your primary residence, leased properties, vehicles, and high-value personal assets to associate deeds, titles, and warranties."
                  action={{
                    label: "Deposit Property Deed / Title",
                    onClick: () => {
                      window.location.href = "/documents?category=PROPERTY_VEHICLE"
                    },
                  }}
                  variant="muted"
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 3: Household & Emergency Contacts */}
          <TabsContent value="family" className="space-y-4">
            <Card className="border-border bg-[#FFFFFF] shadow-subtle rounded-xl">
              <CardContent className="p-8">
                <EmptyState
                  icon={Users}
                  title="Household Profile Unconfigured"
                  description="Define family members, beneficiaries, and designated healthcare proxies to streamline estate directives and emergency life vaults."
                  action={{
                    label: "Configure Household Profile",
                    onClick: () => {
                      window.location.href = "/settings"
                    },
                  }}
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
