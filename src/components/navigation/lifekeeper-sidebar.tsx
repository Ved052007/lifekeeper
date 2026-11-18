"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useUser } from "@clerk/nextjs"
import {
  LayoutDashboard,
  FolderOpen,
  ShieldCheck,
  CreditCard,
  BellRing,
  Sparkles,
  Settings,
  HeartPulse,
  Scale,
  Landmark,
  Users,
  HardDrive,
  PlusCircle,
  Menu,
  X,
  ChevronRight,
  User,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export interface LifekeeperSidebarProps {
  className?: string
  activeItem?: string
  onItemSelect?: (item: string) => void
  storageFormatted?: string
  storagePercent?: number
  onUploadClick?: () => void
}

export function LifekeeperSidebar({
  className,
  activeItem,
  onItemSelect,
  storageFormatted = "0.0 MB of 10.0 GB encrypted",
  storagePercent = 0,
  onUploadClick,
}: LifekeeperSidebarProps) {
  const pathname = usePathname()
  const { user } = useUser()
  const [mobileOpen, setMobileOpen] = React.useState(false)

  // 7 Primary Navigation Sections
  const primaryNav = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/documents", label: "Documents", icon: FolderOpen },
    { href: "/records", label: "Records", icon: ShieldCheck },
    { href: "/subscriptions", label: "Subscriptions", icon: CreditCard },
    { href: "/reminders", label: "Reminders", icon: BellRing },
    { href: "/chat", label: "AI Assistant", icon: Sparkles, badge: "AI" },
    { href: "/settings", label: "Settings", icon: Settings },
  ]

  // Life Categories (Deep vault classification)
  const lifeCategories = [
    { href: "/documents?category=INSURANCE", label: "Insurance Policies", icon: ShieldCheck },
    { href: "/documents?category=HEALTH_MEDICAL", label: "Health & Medical", icon: HeartPulse },
    { href: "/documents?category=LEGAL_ESTATE", label: "Legal & Estate", icon: Scale },
    { href: "/documents?category=TAXES_FINANCE", label: "Property & Taxes", icon: Landmark },
    { href: "/documents?category=FAMILY_IDENTITY", label: "Family & Vital Records", icon: Users },
  ]

  const isRouteActive = (href: string) => {
    if (activeItem) {
      if (activeItem === "overview" && href === "/dashboard") return true
      if (activeItem === "all" && href === "/documents") return true
      if (activeItem === "assistant" && href === "/chat") return true
      if (activeItem === "settings" && href === "/settings") return true
    }
    if (href === "/dashboard") {
      return pathname === "/dashboard" || pathname === "/overview" || pathname === "/"
    }
    return pathname.startsWith(href)
  }

  const userDisplayName = user?.firstName
    ? `${user.firstName} ${user.lastName || ""}`.trim()
    : user?.emailAddresses?.[0]?.emailAddress?.split("@")[0] || "Lifekeeper Member"

  const userInitials = user?.firstName
    ? `${user.firstName[0]}${user.lastName ? user.lastName[0] : ""}`.toUpperCase()
    : "LK"

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4 bg-[#FFFFFF] border-r border-border select-none">
      <div className="space-y-5 overflow-y-auto pr-1">
        {/* Brand & Tagline */}
        <div className="flex items-center justify-between pb-4 border-b border-border/80">
          <Link href={"/dashboard" as any} className="flex items-center gap-2.5 group">
            <div className="flex size-9 items-center justify-center rounded-lg bg-forest text-white shadow-subtle group-hover:bg-forest/90 transition-colors">
              <span className="font-serif text-xl font-bold tracking-tight">L</span>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-serif text-xl font-normal text-foreground tracking-tight">Lifekeeper</span>
                <span className="text-[10px] tracking-widest font-mono uppercase px-1.5 py-0.5 rounded bg-sage text-sage-foreground border border-border/60">
                  SaaS
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground tracking-wide font-sans">
                Your life, organized & understood.
              </p>
            </div>
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1.5 text-muted-foreground hover:text-foreground rounded-md cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Quick Action Button */}
        <div>
          <Button
            variant="forest"
            size="sm"
            className="w-full justify-start gap-2 h-9 text-xs font-medium cursor-pointer shadow-subtle"
            onClick={() => {
              setMobileOpen(false)
              if (onUploadClick) onUploadClick()
              if (onItemSelect) onItemSelect("new-doc")
            }}
          >
            <PlusCircle className="size-4 shrink-0" />
            <span>Store New Document</span>
          </Button>
        </div>

        {/* Primary Navigation Sections */}
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase px-2 mb-1.5 font-sans">
            Navigation
          </p>
          <nav className="space-y-0.5" aria-label="Primary Navigation">
            {primaryNav.map((item) => {
              const Icon = item.icon
              const active = isRouteActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href as any}
                  onClick={() => {
                    setMobileOpen(false)
                    if (onItemSelect) onItemSelect(item.label.toLowerCase())
                  }}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-2 text-xs rounded-md font-medium transition-all group cursor-pointer",
                    active
                      ? "bg-sage/70 text-forest font-semibold shadow-subtle border border-border/60"
                      : "text-foreground hover:bg-muted/70 hover:text-foreground"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className={cn(
                        "size-4 transition-colors",
                        active ? "text-forest" : "text-muted-foreground group-hover:text-foreground"
                      )}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <Badge variant="sage" size="sm" className="text-[10px] py-0 px-1.5 h-4">
                      {item.badge}
                    </Badge>
                  )}
                </Link>
              )
            })}
          </nav>
        </div>

        {/* Life Categories */}
        <div className="space-y-1 pt-2">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase px-2 mb-1.5 font-sans">
            Life Vault Domains
          </p>
          <nav className="space-y-0.5" aria-label="Life Domains">
            {lifeCategories.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href as any}
                  onClick={() => {
                    setMobileOpen(false)
                    if (onItemSelect) onItemSelect(item.label.toLowerCase())
                  }}
                  className="flex items-center justify-between px-2.5 py-1.5 text-xs rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon className="size-3.5 text-muted-foreground/80 group-hover:text-forest transition-colors shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  <ChevronRight className="size-3 text-border group-hover:text-muted-foreground transition-colors" />
                </Link>
              )
            })}
          </nav>
        </div>
      </div>

      {/* Footer Storage Meter & Profile */}
      <div className="pt-3 border-t border-border/80 space-y-2.5">
        {/* Storage Meter */}
        <div className="bg-[#F7F6F2] p-2.5 rounded-lg border border-border/80">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="flex items-center gap-1.5 text-muted-foreground font-medium text-[11px]">
              <HardDrive className="size-3 text-forest" />
              Encrypted Storage
            </span>
            <span className="font-mono text-[11px] text-foreground font-semibold">
              {storagePercent}%
            </span>
          </div>
          <div className="w-full bg-border/80 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-forest h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.max(2, storagePercent)}%` }}
            />
          </div>
          <p className="text-[10px] text-muted-foreground mt-1 truncate">{storageFormatted}</p>
        </div>

        {/* User Profile Card */}
        <Link
          href={"/settings" as any}
          onClick={() => setMobileOpen(false)}
          className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/70 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-2.5 truncate">
            <div className="size-8 rounded-full bg-forest/15 border border-forest/30 flex items-center justify-center text-forest font-serif font-bold text-xs shrink-0">
              {userInitials}
            </div>
            <div className="text-left truncate">
              <p className="text-xs font-semibold text-foreground leading-tight truncate group-hover:text-forest transition-colors">
                {userDisplayName}
              </p>
              <p className="text-[10px] text-muted-foreground font-mono">Personal Life Vault</p>
            </div>
          </div>
          <Badge variant="sage" size="sm" className="text-[10px] shrink-0">
            PRO
          </Badge>
        </Link>
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile Hamburger Button */}
      <div className="md:hidden fixed top-3 left-3 z-40">
        <Button
          variant="outline"
          size="icon"
          className="size-9 bg-card shadow-subtle cursor-pointer border-border"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation sidebar"
        >
          <Menu className="size-4" />
        </Button>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Drawer Aside */}
      <aside
        className={cn(
          "md:hidden fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-200 ease-in-out shadow-dropdown",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Desktop Fixed Sidebar */}
      <aside className={cn("hidden md:block w-64 h-screen shrink-0 sticky top-0", className)}>
        {sidebarContent}
      </aside>
    </>
  )
}
