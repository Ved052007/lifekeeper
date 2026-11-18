"use client"

import * as React from "react"
import {
  FileText,
  ShieldCheck,
  HeartPulse,
  Scale,
  Landmark,
  Users,
  Sparkles,
  Clock,
  Archive,
  Download,
  Share2,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Info,
  Calendar,
  Eye,
  MoreVertical,
  Plus,
  ArrowRight,
  Filter,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SearchInput } from "@/components/ui/search-input"
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog"
import { LifekeeperSidebar } from "@/components/navigation/lifekeeper-sidebar"
import { LifekeeperHeader } from "@/components/navigation/lifekeeper-header"

export default function ComponentsShowcasePage() {
  const [activeTab, setActiveTab] = React.useState("components")
  const [activeCategory, setActiveCategory] = React.useState("all")
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [isDarkMode, setIsDarkMode] = React.useState(false)

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search)
      const tabParam = params.get("tab")
      if (tabParam) setActiveTab(tabParam)
      if (params.get("modal") === "true") setDialogOpen(true)
      if (params.get("confirm") === "true") setConfirmOpen(true)
    }
  }, [])

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev
      if (next) {
        document.documentElement.classList.add("dark")
      } else {
        document.documentElement.classList.remove("dark")
      }
      return next
    })
  }

  const sampleDocuments = [
    {
      id: "doc-1",
      title: "State Farm Homeowners Policy 2026",
      category: "Insurance",
      categoryIcon: ShieldCheck,
      categoryBadge: "forest",
      updatedAt: "Oct 14, 2026",
      size: "2.4 MB",
      status: "Active",
      statusVariant: "active" as const,
    },
    {
      id: "doc-2",
      title: "Comprehensive Bloodwork & Metabolic Panel",
      category: "Medical",
      categoryIcon: HeartPulse,
      categoryBadge: "sage",
      updatedAt: "Sep 28, 2026",
      size: "840 KB",
      status: "Active",
      statusVariant: "active" as const,
    },
    {
      id: "doc-3",
      title: "Revocable Living Trust & Healthcare Proxy",
      category: "Legal & Estate",
      categoryIcon: Scale,
      categoryBadge: "neutral",
      updatedAt: "Aug 15, 2026",
      size: "4.1 MB",
      status: "Review Due",
      statusVariant: "pending" as const,
    },
    {
      id: "doc-4",
      title: "Form 1040 Federal Tax Return (2025)",
      category: "Taxes",
      categoryIcon: Landmark,
      categoryBadge: "neutral",
      updatedAt: "Apr 12, 2026",
      size: "1.2 MB",
      status: "Archived",
      statusVariant: "archived" as const,
    },
  ]

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Full Interactive Lifekeeper Sidebar */}
        <LifekeeperSidebar
          activeItem={activeCategory}
          onItemSelect={(id: string) => setActiveCategory(id)}
        />

        {/* Main Workspace Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <LifekeeperHeader
            breadcrumbs={["Lifekeeper", "Design Foundation", "Component System"]}
            onUploadClick={() => setDialogOpen(true)}
            onAssistantClick={() => setConfirmOpen(true)}
          />

          <main className="flex-1 p-6 sm:p-8 max-w-6xl mx-auto w-full space-y-12">
            {/* Editorial Showcase Hero */}
            <div className="border-b border-border/80 pb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="editorial-tag">Design System v1.0</span>
                  <Badge variant="forest" size="sm">Lifekeeper Foundation</Badge>
                </div>
                <h1 className="font-serif text-4xl sm:text-5xl font-normal text-foreground tracking-tight">
                  Your life, organized and understood.
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base mt-2 max-w-2xl leading-relaxed">
                  A warm, editorial design language engineered for life administration: insurance, medical vaults, estate contracts, and AI-synthesized personal knowledge.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleDarkMode}
                  className="gap-2 text-xs"
                >
                  <span>{isDarkMode ? "☀️ Light Mode" : "🌙 Dark Mode"}</span>
                </Button>
                <Button
                  variant="forest"
                  size="sm"
                  onClick={() => setDialogOpen(true)}
                  className="gap-1.5 text-xs"
                >
                  <Plus className="size-4" />
                  <span>Interactive Dialog</span>
                </Button>
              </div>
            </div>

            {/* Design Tokens Palette Bar */}
            <section aria-labelledby="palette-heading" className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 id="palette-heading" className="font-serif text-2xl font-normal">Color Palette & Tokens</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Warm paper foundation with earth-inspired botanical accents.</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                <div className="p-3 rounded-lg border border-border bg-[#F7F6F2] shadow-subtle">
                  <div className="h-10 rounded border border-border/60 bg-[#F7F6F2] mb-2" />
                  <p className="text-xs font-semibold">Background</p>
                  <p className="text-[10px] font-mono text-muted-foreground">#F7F6F2</p>
                </div>
                <div className="p-3 rounded-lg border border-border bg-[#FFFFFF] shadow-subtle">
                  <div className="h-10 rounded border border-border bg-[#FFFFFF] mb-2" />
                  <p className="text-xs font-semibold">Surface / Card</p>
                  <p className="text-[10px] font-mono text-muted-foreground">#FFFFFF</p>
                </div>
                <div className="p-3 rounded-lg border border-border bg-card shadow-subtle">
                  <div className="h-10 rounded bg-[#47634F] mb-2" />
                  <p className="text-xs font-semibold">Forest Green</p>
                  <p className="text-[10px] font-mono text-muted-foreground">#47634F</p>
                </div>
                <div className="p-3 rounded-lg border border-border bg-card shadow-subtle">
                  <div className="h-10 rounded bg-[#E8EDE5] border border-border/60 mb-2" />
                  <p className="text-xs font-semibold">Pale Sage</p>
                  <p className="text-[10px] font-mono text-muted-foreground">#E8EDE5</p>
                </div>
                <div className="p-3 rounded-lg border border-border bg-card shadow-subtle">
                  <div className="h-10 rounded bg-[#B9785C] mb-2" />
                  <p className="text-xs font-semibold">Terracotta</p>
                  <p className="text-[10px] font-mono text-muted-foreground">#B9785C</p>
                </div>
                <div className="p-3 rounded-lg border border-border bg-card shadow-subtle">
                  <div className="h-10 rounded bg-[#242721] mb-2" />
                  <p className="text-xs font-semibold">Primary Text</p>
                  <p className="text-[10px] font-mono text-muted-foreground">#242721</p>
                </div>
                <div className="p-3 rounded-lg border border-border bg-card shadow-subtle">
                  <div className="h-10 rounded bg-[#777A72] mb-2" />
                  <p className="text-xs font-semibold">Secondary Text</p>
                  <p className="text-[10px] font-mono text-muted-foreground">#777A72</p>
                </div>
                <div className="p-3 rounded-lg border border-border bg-card shadow-subtle">
                  <div className="h-10 rounded bg-[#E8E6DF] mb-2" />
                  <p className="text-xs font-semibold">Border</p>
                  <p className="text-[10px] font-mono text-muted-foreground">#E8E6DF</p>
                </div>
              </div>
            </section>

            {/* Component Tabs Section */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList variant="underline" className="w-full justify-start">
                <TabsTrigger value="components" variant="underline">Core UI Primitives</TabsTrigger>
                <TabsTrigger value="data-table" variant="underline">Documents & Tables</TabsTrigger>
                <TabsTrigger value="editorial-cards" variant="underline">Cards & Summaries</TabsTrigger>
                <TabsTrigger value="empty-states" variant="underline">Empty States & Skeletons</TabsTrigger>
              </TabsList>

              {/* TAB 1: Core UI Primitives */}
              <TabsContent value="components" className="space-y-10 pt-4">
                {/* 1. Buttons */}
                <div className="space-y-4">
                  <h3 className="font-serif text-2xl font-normal text-foreground">1. Buttons & Interaction States</h3>
                  <div className="flex flex-wrap items-center gap-3 p-6 rounded-lg border border-border bg-card shadow-subtle">
                    <Button variant="forest">Primary Forest</Button>
                    <Button variant="terracotta">Terracotta Accent</Button>
                    <Button variant="sage">Pale Sage</Button>
                    <Button variant="secondary">Warm Neutral</Button>
                    <Button variant="outline">Clean Outline</Button>
                    <Button variant="ghost">Ghost Button</Button>
                    <Button variant="destructive">Destructive</Button>
                    <Button variant="link">Inline Link</Button>
                    <Button variant="forest" size="sm">Small</Button>
                    <Button variant="forest" size="lg">Large Action</Button>
                    <Button variant="forest" disabled>Disabled State</Button>
                  </div>
                </div>

                {/* 2. Inputs & Search Fields */}
                <div className="space-y-4">
                  <h3 className="font-serif text-2xl font-normal text-foreground">2. Inputs & Search Fields</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 rounded-lg border border-border bg-card shadow-subtle">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground">Standard Input</label>
                      <Input placeholder="e.g. Life Insurance Policy No." />
                      <p className="text-[11px] text-muted-foreground">Enter your policy identification code.</p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground">Search Field with Shortcut</label>
                      <SearchInput
                        placeholder="Search document vault..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onClear={() => setSearchQuery("")}
                      />
                      <p className="text-[11px] text-muted-foreground">Quick filter documents and metadata.</p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Disabled Field</label>
                      <Input disabled value="Protected immutable vault record" />
                      <p className="text-[11px] text-muted-foreground">Read-only system attribute.</p>
                    </div>
                  </div>
                </div>

                {/* 3. Badges & Status Tags */}
                <div className="space-y-4">
                  <h3 className="font-serif text-2xl font-normal text-foreground">3. Badges & Category Labels</h3>
                  <div className="flex flex-wrap items-center gap-3 p-6 rounded-lg border border-border bg-card shadow-subtle">
                    <Badge variant="forest">Forest Brand</Badge>
                    <Badge variant="sage">Pale Sage</Badge>
                    <Badge variant="terracotta">Terracotta Due</Badge>
                    <Badge variant="neutral">Neutral Vault</Badge>
                    <Badge variant="outline">Outline Badge</Badge>
                    <Badge variant="active">● Active Policy</Badge>
                    <Badge variant="pending">▲ Renewal Pending</Badge>
                    <Badge variant="archived">■ Archived</Badge>
                    <span className="editorial-tag">Vol. 2026 — Life Vault</span>
                  </div>
                </div>

                {/* 4. Dropdowns, Tooltips & Dialog Triggers */}
                <div className="space-y-4">
                  <h3 className="font-serif text-2xl font-normal text-foreground">4. Overlays: Dropdowns, Dialogs & Tooltips</h3>
                  <div className="flex flex-wrap items-center gap-4 p-6 rounded-lg border border-border bg-card shadow-subtle">
                    {/* Dropdown */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="gap-2">
                          <span>Vault Options</span>
                          <MoreVertical className="size-4 text-muted-foreground" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuLabel>Document Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="gap-2">
                          <Eye className="size-4 text-forest" />
                          <span>View Details</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem className="gap-2">
                          <Download className="size-4 text-muted-foreground" />
                          <span>Download Decrypted</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem className="gap-2">
                          <Share2 className="size-4 text-muted-foreground" />
                          <span>Generate Secure Grant</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => setConfirmOpen(true)}
                          className="gap-2 text-destructive focus:text-destructive focus:bg-destructive/10"
                        >
                          <Trash2 className="size-4" />
                          <span>Archive Record</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    {/* Tooltip */}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="sage" className="gap-2">
                          <Info className="size-4" />
                          <span>Hover for Tooltip</span>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <span>Encrypted with AES-256-GCM authenticated cipher</span>
                      </TooltipContent>
                    </Tooltip>

                    {/* Dialog Trigger */}
                    <Button variant="forest" onClick={() => setDialogOpen(true)}>
                      Open Life Record Dialog
                    </Button>

                    {/* Confirmation Dialog Trigger */}
                    <Button variant="terracotta" onClick={() => setConfirmOpen(true)}>
                      Trigger Confirmation
                    </Button>
                  </div>
                </div>
              </TabsContent>

              {/* TAB 2: Documents & Tables */}
              <TabsContent value="data-table" className="space-y-6 pt-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-serif text-2xl font-normal text-foreground">Document Vault Records</h3>
                    <p className="text-xs text-muted-foreground">Editorial data grid with category badges, timestamps, and row actions.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                      <Filter className="size-3.5" />
                      <span>Filter Categories</span>
                    </Button>
                    <Button variant="forest" size="sm" className="gap-1.5 text-xs" onClick={() => setDialogOpen(true)}>
                      <Plus className="size-3.5" />
                      <span>Add File</span>
                    </Button>
                  </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Document Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Last Verified</TableHead>
                      <TableHead>Size</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sampleDocuments.map((doc) => {
                      const Icon = doc.categoryIcon
                      return (
                        <TableRow key={doc.id}>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-3">
                              <div className="size-8 rounded-md bg-sage/50 border border-border/80 flex items-center justify-center text-forest shrink-0">
                                <Icon className="size-4 stroke-[1.75]" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-foreground hover:text-forest transition-colors cursor-pointer">
                                  {doc.title}
                                </p>
                                <p className="text-[11px] text-muted-foreground font-mono">ID: {doc.id}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="sage" size="sm">{doc.category}</Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono">
                            {doc.updatedAt}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono">
                            {doc.size}
                          </TableCell>
                          <TableCell>
                            <Badge variant={doc.statusVariant} size="sm">
                              {doc.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="size-8">
                                  <MoreVertical className="size-4 text-muted-foreground" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem className="gap-2">
                                  <Eye className="size-3.5" />
                                  <span>Inspect Content</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem className="gap-2">
                                  <Download className="size-3.5" />
                                  <span>Download</span>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => setConfirmOpen(true)}
                                  className="gap-2 text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="size-3.5" />
                                  <span>Remove</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TabsContent>

              {/* TAB 3: Cards & Summaries */}
              <TabsContent value="editorial-cards" className="space-y-6 pt-4">
                <div>
                  <h3 className="font-serif text-2xl font-normal text-foreground">Editorial Cards & Information Architecture</h3>
                  <p className="text-xs text-muted-foreground">Warm, refined surface cards combining typography with functional metrics.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Card 1: Medical summary */}
                  <Card variant="default">
                    <CardHeader>
                      <div className="flex items-center justify-between mb-1">
                        <span className="editorial-tag">Health & Wellness</span>
                        <Badge variant="active" size="sm">Up to Date</Badge>
                      </div>
                      <CardTitle serif>Annual Health Ledger</CardTitle>
                      <CardDescription>
                        All lab diagnostics, prescriptions, and specialist consultations synchronized and summarized.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="p-3 rounded-md bg-muted/40 border border-border/60">
                        <div className="flex justify-between items-center text-xs mb-1">
                          <span className="font-medium text-foreground">Recent Checkup</span>
                          <span className="font-mono text-muted-foreground">Sep 2026</span>
                        </div>
                        <p className="text-xs text-muted-foreground">Cardiology & metabolic markers normal.</p>
                      </div>
                    </CardContent>
                    <CardFooter className="justify-between">
                      <span className="text-xs text-muted-foreground">24 documents attached</span>
                      <Button variant="link" className="text-xs gap-1">
                        <span>Review</span>
                        <ArrowRight className="size-3" />
                      </Button>
                    </CardFooter>
                  </Card>

                  {/* Card 2: Insurance policy summary */}
                  <Card variant="sage">
                    <CardHeader>
                      <div className="flex items-center justify-between mb-1">
                        <span className="editorial-tag">Protection</span>
                        <Badge variant="terracotta" size="sm">Renewal in 38d</Badge>
                      </div>
                      <CardTitle serif>Homeowners & Umbrella</CardTitle>
                      <CardDescription>
                        State Farm Policy #SF-84920 covering primary dwelling and personal liability up to $1.0M.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex justify-between text-xs py-1 border-b border-border/50">
                        <span className="text-muted-foreground">Annual Premium</span>
                        <span className="font-mono font-medium">$1,840.00</span>
                      </div>
                      <div className="flex justify-between text-xs py-1 border-b border-border/50">
                        <span className="text-muted-foreground">Deductible</span>
                        <span className="font-mono font-medium">$2,500.00</span>
                      </div>
                    </CardContent>
                    <CardFooter className="justify-between">
                      <span className="text-xs text-muted-foreground">Verified by AI</span>
                      <Button variant="forest" size="sm" className="text-xs">
                        View Coverage
                      </Button>
                    </CardFooter>
                  </Card>

                  {/* Card 3: AI Assistant Insight Card */}
                  <Card variant="default">
                    <CardHeader>
                      <div className="flex items-center justify-between mb-1">
                        <span className="editorial-tag">Synthesized Insight</span>
                        <Sparkles className="size-4 text-forest" />
                      </div>
                      <CardTitle serif>Estate Planning Action</CardTitle>
                      <CardDescription>
                        Lifekeeper detected that your Healthcare Proxy was executed 5 years ago and may require renewal.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="p-3 rounded-md bg-terracotta/10 border border-terracotta/20 text-xs text-terracotta leading-relaxed">
                        Notice: Local jurisdiction statutes recommend re-affirming healthcare directives every 36-60 months.
                      </div>
                    </CardContent>
                    <CardFooter className="justify-between">
                      <span className="text-xs text-muted-foreground font-mono">AI Confidence 94%</span>
                      <Button variant="outline" size="sm" className="text-xs">
                        Dismiss
                      </Button>
                    </CardFooter>
                  </Card>
                </div>
              </TabsContent>

              {/* TAB 4: Empty States & Skeletons */}
              <TabsContent value="empty-states" className="space-y-10 pt-4">
                <div className="space-y-4">
                  <h3 className="font-serif text-2xl font-normal text-foreground">Empty State Patterns</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <EmptyState
                      icon={ShieldCheck}
                      title="No Insurance Policies Yet"
                      description="Upload your auto, home, life, or umbrella policy PDFs. Lifekeeper will extract your coverage limits and renewal dates automatically."
                      actionLabel="Upload First Policy"
                      secondaryActionLabel="Learn How It Works"
                      onAction={() => setDialogOpen(true)}
                    />

                    <EmptyState
                      icon={Scale}
                      title="Legal & Estate Vault Empty"
                      description="Securely store wills, powers of attorney, trust agreements, and deeds with bank-grade encryption and selective beneficiary sharing."
                      actionLabel="Deposit Legal Document"
                      variant="dashed"
                      onAction={() => setDialogOpen(true)}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-serif text-2xl font-normal text-foreground">Loading Skeleton States</h3>
                  <p className="text-xs text-muted-foreground">Warm neutral placeholders simulating content loading without jarring layouts.</p>
                  <div className="p-6 rounded-lg border border-border bg-card shadow-subtle space-y-4 max-w-xl">
                    <div className="flex items-center gap-3">
                      <Skeleton variant="avatar" />
                      <div className="space-y-1.5 flex-1">
                        <Skeleton variant="text" width="60%" />
                        <Skeleton variant="line" width="40%" />
                      </div>
                    </div>
                    <Skeleton variant="text" width="100%" />
                    <Skeleton variant="text" width="85%" />
                    <div className="flex gap-2 pt-2">
                      <Skeleton variant="button" />
                      <Skeleton variant="button" width={80} />
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </main>
        </div>

        {/* Modal: Interactive Life Record Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <div className="flex items-center gap-2 mb-1">
                <span className="editorial-tag">New Record</span>
                <Badge variant="forest" size="sm">Encrypted Deposit</Badge>
              </div>
              <DialogTitle serif>Add Life Document to Vault</DialogTitle>
              <DialogDescription>
                Deposit a document into your private Lifekeeper vault. It will be encrypted with AES-256-GCM and indexed for AI questions.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Document Title</label>
                <Input placeholder="e.g. Nationwide Pet Insurance Policy" />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Life Administration Domain</label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-md border border-forest/60 bg-sage/40 flex items-center gap-2 cursor-pointer font-medium text-forest">
                    <ShieldCheck className="size-4" />
                    <span>Insurance</span>
                  </div>
                  <div className="p-2.5 rounded-md border border-border bg-card hover:bg-muted/50 flex items-center gap-2 cursor-pointer text-muted-foreground">
                    <HeartPulse className="size-4" />
                    <span>Medical</span>
                  </div>
                  <div className="p-2.5 rounded-md border border-border bg-card hover:bg-muted/50 flex items-center gap-2 cursor-pointer text-muted-foreground">
                    <Scale className="size-4" />
                    <span>Legal & Estate</span>
                  </div>
                  <div className="p-2.5 rounded-md border border-border bg-card hover:bg-muted/50 flex items-center gap-2 cursor-pointer text-muted-foreground">
                    <Landmark className="size-4" />
                    <span>Taxes & Finance</span>
                  </div>
                </div>
              </div>

              <div className="p-6 border border-dashed border-border rounded-lg text-center bg-muted/20">
                <p className="text-xs font-medium text-foreground">Drop PDF, DOCX, or scanned document here</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">Maximum file size: 50MB</p>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="forest" size="sm" onClick={() => setDialogOpen(false)}>
                Save to Vault
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Confirmation Dialog */}
        <ConfirmationDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Archive Life Document?"
          description="Archiving will move this document out of active search results while retaining its encrypted cryptographic proof in your permanent record."
          confirmLabel="Archive Record"
          variant="terracotta"
          onConfirm={() => {
            // Confirm handler
          }}
        />
      </div>
    </TooltipProvider>
  )
}
