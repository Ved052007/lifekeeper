"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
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
} from "lucide-react"
import { cn } from "@/lib/utils"

export interface GlobalSearchDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUploadClick?: () => void
}

interface SearchItem {
  id: string
  title: string
  subtitle: string
  category: "Navigation" | "Category" | "Action"
  icon: React.ElementType
  href?: string
  action?: () => void
}

export function GlobalSearchDialog({
  open,
  onOpenChange,
  onUploadClick,
}: GlobalSearchDialogProps) {
  const router = useRouter()
  const [query, setQuery] = React.useState("")

  const items: SearchItem[] = [
    // Primary navigation sections
    { id: "nav-overview", title: "Overview Dashboard", subtitle: "Vault metrics, recent activity & priorities", category: "Navigation", icon: LayoutDashboard, href: "/dashboard" },
    { id: "nav-documents", title: "Document Vault", subtitle: "All stored policies, records, and files", category: "Navigation", icon: FolderOpen, href: "/documents" },
    { id: "nav-records", title: "Life Records & Assets", subtitle: "Structured vital records and properties", category: "Navigation", icon: ShieldCheck, href: "/records" },
    { id: "nav-subscriptions", title: "Subscriptions & Recurring", subtitle: "Active recurring fees, plans & renewals", category: "Navigation", icon: CreditCard, href: "/subscriptions" },
    { id: "nav-reminders", title: "Reminders & Deadlines", subtitle: "Upcoming policy expirations and dates", category: "Navigation", icon: BellRing, href: "/reminders" },
    { id: "nav-chat", title: "AI Life Assistant", subtitle: "Ask questions across your entire vault", category: "Navigation", icon: Sparkles, href: "/chat" },
    { id: "nav-settings", title: "Vault Settings & Access", subtitle: "Security, encryption, and preferences", category: "Navigation", icon: Settings, href: "/settings" },

    // Life categories
    { id: "cat-insurance", title: "Insurance Policies", subtitle: "Home, auto, umbrella, health, and life", category: "Category", icon: ShieldCheck, href: "/documents?category=INSURANCE" },
    { id: "cat-health", title: "Health & Medical", subtitle: "Doctor consultations, prescriptions, labs", category: "Category", icon: HeartPulse, href: "/documents?category=HEALTH_MEDICAL" },
    { id: "cat-legal", title: "Legal & Estate", subtitle: "Wills, powers of attorney, healthcare proxy", category: "Category", icon: Scale, href: "/documents?category=LEGAL_ESTATE" },
    { id: "cat-finance", title: "Property & Taxes", subtitle: "Tax returns, deeds, vehicle titles", category: "Category", icon: Landmark, href: "/documents?category=TAXES_FINANCE" },
    { id: "cat-family", title: "Family & Vital Records", subtitle: "Passports, birth certificates, SSN cards", category: "Category", icon: Users, href: "/documents?category=FAMILY_IDENTITY" },

    // Actions
    {
      id: "act-upload",
      title: "Deposit Life Document",
      subtitle: "Securely upload and encrypt a new document",
      category: "Action",
      icon: UploadCloud,
      action: () => {
        onOpenChange(false)
        if (onUploadClick) onUploadClick()
      },
    },
    {
      id: "act-ask",
      title: "Ask AI: 'When is my insurance due?'",
      subtitle: "Synthesize immediate answers with AI",
      category: "Action",
      icon: Sparkles,
      href: "/chat?prompt=When+is+my+insurance+due",
    },
  ]

  const filteredItems = React.useMemo(() => {
    if (!query.trim()) return items
    const q = query.toLowerCase()
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    )
  }, [query])

  const [selectedIndex, setSelectedIndex] = React.useState(0)

  React.useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  const handleSelect = (item: SearchItem) => {
    onOpenChange(false)
    setQuery("")
    if (item.action) {
      item.action()
    } else if (item.href) {
      router.push(item.href as any)
    }
  }

  // Keyboard navigation for items and ⌘K / Ctrl+K
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, onOpenChange])

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filteredItems.length === 0) return

    if (e.key === "ArrowDown") {
      e.preventDefault()
      setSelectedIndex((prev) => (prev + 1) % filteredItems.length)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length)
    } else if (e.key === "Enter") {
      e.preventDefault()
      const selected = filteredItems[selectedIndex]
      if (selected) {
        handleSelect(selected)
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 gap-0 overflow-hidden bg-card border-border shadow-dropdown rounded-xl">
        <DialogTitle className="sr-only">Global Search</DialogTitle>
        <div className="flex items-center gap-2.5 px-4 border-b border-border bg-[#FFFFFF]">
          <Search className="size-4 text-muted-foreground shrink-0" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search vault, documents, reminders, policies (e.g. 'State Farm', 'Taxes')..."
            className="h-12 border-0 bg-transparent px-0 text-sm focus-visible:ring-0 placeholder:text-muted-foreground/70"
            autoFocus
          />
          <Badge variant="sage" size="sm" className="font-mono text-[10px] hidden sm:inline-flex">
            ESC to close
          </Badge>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-1">
          {filteredItems.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <p className="text-xs font-semibold text-foreground">No matching vault items found</p>
              <p className="text-[11px] text-muted-foreground">Try searching for a category, document title, or action.</p>
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const Icon = item.icon
              const isSelected = idx === selectedIndex
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between p-2.5 px-3 rounded-lg text-left transition-colors group cursor-pointer ${
                    isSelected ? 'bg-sage/50 text-foreground ring-1 ring-forest/30' : 'hover:bg-muted/70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="size-8 rounded-md bg-sage/60 border border-border/60 flex items-center justify-center text-forest shrink-0 group-hover:bg-sage">
                      <Icon className="size-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground group-hover:text-forest transition-colors">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{item.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral" size="sm" className="text-[10px]">
                      {item.category}
                    </Badge>
                    <ArrowRight className="size-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </button>
              )
            })
          )}
        </div>

        <div className="p-2.5 px-4 border-t border-border/80 bg-[#F7F6F2]/70 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>Navigate with <strong>↑</strong> <strong>↓</strong> and <strong>Enter</strong></span>
          <span className="font-mono">Lifekeeper Search v1.0</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
