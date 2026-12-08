"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import type { Route } from "next"
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Search,
  LayoutDashboard,
  FolderOpen,
  FileText,
  CreditCard,
  BellRing,
  Sparkles,
  Settings,
  ShieldCheck,
  HeartPulse,
  Scale,
  Landmark,
  Users,
  UploadCloud,
  ArrowRight,
  Package,
  Calendar,
  Receipt,
  Loader2,
  ListChecks,
  FileStack,
  GitCompareArrows,
  CalendarRange,
} from "lucide-react"
import type { GlobalSearchResultItem } from "@/app/api/v1/search/global/route"

export interface GlobalSearchDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUploadClick?: () => void
  restoreFocus?: () => void
}

interface SearchItem {
  id: string
  title: string
  subtitle: string
  category: string
  icon: React.ElementType
  href?: string
  action?: () => void
}

const DEFAULT_ITEMS: SearchItem[] = [
  // Primary navigation sections
  { id: "nav-overview", title: "Overview Dashboard", subtitle: "Vault metrics, recent activity & priorities", category: "Navigation", icon: LayoutDashboard, href: "/dashboard" },
  { id: "nav-inbox", title: "Smart Inbox", subtitle: "Capture files and review suggested records", category: "Navigation", icon: FileText, href: "/documents/inbox" },
  { id: "nav-actions", title: "Action Center", subtitle: "Review deadlines, changes, and next steps", category: "Navigation", icon: ListChecks, href: "/records/actions" },
  { id: "nav-readiness", title: "Life Readiness", subtitle: "Plan events and simulate date changes", category: "Navigation", icon: CalendarRange, href: "/records/readiness" },
  { id: "nav-evidence", title: "Evidence Packs", subtitle: "Assemble and export claim evidence", category: "Navigation", icon: FileStack, href: "/records/evidence-packs" },
  { id: "nav-insights", title: "Record Insights", subtitle: "Review risks and opportunities across records", category: "Navigation", icon: ShieldCheck, href: "/records/insights" },
  { id: "nav-compare", title: "Compare documents", subtitle: "Review policy renewals and version differences", category: "Navigation", icon: GitCompareArrows, href: "/documents/compare" },
  { id: "nav-documents", title: "Document Vault", subtitle: "All stored policies, records, and files", category: "Navigation", icon: FolderOpen, href: "/documents" },
  { id: "nav-records", title: "Life Records & Assets", subtitle: "Structured vital records and properties", category: "Navigation", icon: ShieldCheck, href: "/records" },
  { id: "nav-subscriptions", title: "Subscriptions & Recurring", subtitle: "Active recurring fees, plans & renewals", category: "Navigation", icon: CreditCard, href: "/subscriptions" },
  { id: "nav-reminders", title: "Reminders & Deadlines", subtitle: "Upcoming policy expirations and dates", category: "Navigation", icon: BellRing, href: "/reminders" },
  { id: "nav-chat", title: "AI Life Assistant", subtitle: "Ask questions across your entire vault", category: "Navigation", icon: Sparkles, href: "/chat" },
  { id: "nav-onboarding", title: "Setup & Onboarding Tour", subtitle: "Guided walkthrough of your life vault", category: "Navigation", icon: Sparkles, href: "/onboarding" },
  { id: "nav-settings", title: "Vault Settings & Access", subtitle: "Security, encryption, and preferences", category: "Navigation", icon: Settings, href: "/settings" },

  // Life categories
  { id: "cat-insurance", title: "Insurance Policies", subtitle: "Home, auto, umbrella, health, and life", category: "Category", icon: ShieldCheck, href: "/documents?category=INSURANCE" },
  { id: "cat-health", title: "Health & Medical", subtitle: "Doctor consultations, prescriptions, labs", category: "Category", icon: HeartPulse, href: "/documents?category=HEALTH_MEDICAL" },
  { id: "cat-legal", title: "Legal & Estate", subtitle: "Wills, powers of attorney, healthcare proxy", category: "Category", icon: Scale, href: "/documents?category=LEGAL_ESTATE" },
  { id: "cat-finance", title: "Property & Taxes", subtitle: "Tax returns, deeds, vehicle titles", category: "Category", icon: Landmark, href: "/documents?category=TAXES_FINANCE" },
  { id: "cat-family", title: "Family & Vital Records", subtitle: "Passports, birth certificates, SSN cards", category: "Category", icon: Users, href: "/documents?category=FAMILY_IDENTITY" },
]

export function GlobalSearchDialog({
  open,
  onOpenChange,
  onUploadClick,
  restoreFocus,
}: GlobalSearchDialogProps) {
  const router = useRouter()
  const [query, setQuery] = React.useState("")
  const [response, setResponse] = React.useState<{ query: string; results: SearchItem[]; failed?: boolean }>()
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const listId = React.useId()
  const resultsRef = React.useRef<HTMLDivElement>(null)
  const term = query.trim()
  const currentResponse = response?.query === term ? response : undefined
  const isSearching = !!term && !currentResponse

  React.useEffect(() => {
    if (!open || !term) return
    const controller = new AbortController()
    const timeout = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/search/global?q=${encodeURIComponent(term)}&limit=25`, { signal: controller.signal })
        if (!res.ok) throw new Error('Search unavailable')
        const data = await res.json()
        if (!data.success || !Array.isArray(data.results)) throw new Error('Search unavailable')
        const icons = { subscription: CreditCard, bill: Receipt, warranty: ShieldCheck, asset: Package, reminder: Calendar, document: FileText }
        const results = (data.results as GlobalSearchResultItem[]).map(result => ({
          id: `db-${result.type}-${result.id}`,
          title: result.title,
          subtitle: result.snippet,
          category: result.category,
          icon: icons[result.type] ?? FileText,
          href: result.href,
        }))
        if (!controller.signal.aborted) setResponse({ query: term, results })
      } catch {
        if (!controller.signal.aborted) setResponse({ query: term, results: [], failed: true })
      }
    }, 250)
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [open, term])

  const actions: SearchItem[] = onUploadClick ? [{
    id: "act-upload",
    title: "Upload document",
    subtitle: "Add a file to the vault",
    category: "Action",
    icon: UploadCloud,
    action: onUploadClick,
  }] : []
  const localItems = [...DEFAULT_ITEMS, ...actions]
  const items = term ? [
    ...(currentResponse?.results ?? []),
    ...localItems.filter(item => `${item.title} ${item.subtitle}`.toLowerCase().includes(term.toLowerCase())),
    ...(isSearching ? [] : [{
      id: "act-ask-query",
      title: `Ask the assistant about “${term}”`,
      subtitle: "Send this question to the assistant",
      category: "Assistant",
      icon: Sparkles,
      href: `/chat?prompt=${encodeURIComponent(term)}`,
    }]),
  ] : localItems
  const activeIndex = Math.min(selectedIndex, items.length - 1)

  function changeOpen(nextOpen: boolean) {
    if (!nextOpen) {
      setQuery("")
      setResponse(undefined)
      setSelectedIndex(0)
    }
    onOpenChange(nextOpen)
  }

  function select(item: SearchItem) {
    changeOpen(false)
    if (item.action) item.action()
    else if (item.href) router.push(item.href as Route)
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !items.length) return
    if (event.key === "Enter") {
      event.preventDefault()
      select(items[activeIndex])
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      const next = (activeIndex + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
      setSelectedIndex(next)
      resultsRef.current?.children[next]?.scrollIntoView({ block: "nearest" })
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent
        aria-describedby={undefined}
        className="w-[calc(100%-1rem)] max-w-xl gap-0 overflow-hidden rounded-lg border-t-2 border-t-primary p-0 [&>button:last-child]:right-2 [&>button:last-child]:top-1 [&>button:last-child]:grid [&>button:last-child]:size-11 [&>button:last-child]:place-items-center"
        onCloseAutoFocus={event => {
          if (restoreFocus) {
            event.preventDefault()
            restoreFocus()
          }
        }}
      >
        <DialogTitle className="sr-only">Global search</DialogTitle>
        <div className="flex items-center gap-3 border-b border-border pl-4 pr-14">
          {isSearching ? <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin text-primary" /> : <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
          <Input
            role="combobox"
            aria-label="Search your vault"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={items[activeIndex] ? `${listId}-${activeIndex}` : undefined}
            value={query}
            onChange={event => {
              setQuery(event.target.value)
              if (event.target.value.trim() !== term) setResponse(undefined)
              setSelectedIndex(0)
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search documents, records or actions"
            className="h-12 border-0 bg-transparent px-1 focus-visible:ring-0"
            autoFocus
          />
        </div>

        <div role="status" className="border-b border-border px-4 py-2 text-xs text-muted-foreground">
          {!term ? "Go to a workspace or start an action" : isSearching ? "Searching your vault…" : currentResponse?.failed ? "Vault search is unavailable. Workspace actions are available below." : `${currentResponse?.results.length ?? 0} matching vault records`}
        </div>

        <div id={listId} role="listbox" aria-label="Search results" ref={resultsRef} className="max-h-[min(60dvh,24rem)] overflow-y-auto p-1.5">
          {items.map((item, index) => (
            <div
              key={item.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              onPointerMove={() => setSelectedIndex(index)}
              onClick={() => select(item)}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left aria-selected:bg-accent"
            >
              <item.icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{item.title}</p>
                <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
              </div>
              <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{item.category}</span>
              {index === activeIndex && <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-primary" />}
            </div>
          ))}
        </div>

        <div className="border-t border-border bg-background px-4 py-2 text-xs text-muted-foreground">
          Use ↑ and ↓ to choose, Enter to open, and Esc to close.
        </div>
      </DialogContent>
    </Dialog>
  )
}
