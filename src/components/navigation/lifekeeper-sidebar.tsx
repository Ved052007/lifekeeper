"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useUser, SignOutButton } from "@clerk/nextjs"
import {
  FolderOpen, ShieldCheck, CreditCard, BellRing, Sparkles, ListChecks, CalendarRange,
  Inbox, Settings, HeartPulse, Scale, Landmark, Users, Plus, Menu, LogOut, ChevronDown, FileStack, Layers, FileText,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"

const primaryNav = [
  { href: "/records/actions", label: "Needs attention", icon: ListChecks },
  { href: "/documents", label: "Documents", icon: FolderOpen },
  { href: "/records", label: "Records", icon: ShieldCheck },
] as const

const workspaceTools = [
  { href: "/documents/inbox", label: "Smart Inbox", icon: Inbox },
  { href: "/records/readiness", label: "Life Readiness", icon: CalendarRange },
  { href: "/records/evidence-packs", label: "Evidence packs", icon: FileStack },
  { href: "/subscriptions", label: "Subscriptions", icon: CreditCard },
  { href: "/reminders", label: "Reminders and calendar", icon: BellRing },
  { href: "/chat", label: "Assistant", icon: Sparkles },
  { href: "/settings", label: "Account and settings", icon: Settings },
] as const

const lifeCategories = [
  { href: "/documents?category=INSURANCE", label: "Insurance policies", icon: ShieldCheck },
  { href: "/documents?category=HEALTH_MEDICAL", label: "Health & medical", icon: HeartPulse },
  { href: "/documents?category=LEGAL_ESTATE", label: "Legal & estate", icon: Scale },
  { href: "/documents?category=TAXES_FINANCE", label: "Property & taxes", icon: Landmark },
  { href: "/documents?category=FAMILY_IDENTITY", label: "Family & vital records", icon: Users },
  { href: "/documents?category=MISCELLANEOUS", label: "Miscellaneous", icon: Layers },
  { href: "/documents?category=OTHER", label: "Other documents", icon: FileText },
] as const

export interface LifekeeperSidebarProps {
  className?: string
  activeItem?: string
  onItemSelect?: (item: string) => void
  storageFormatted?: string
  storagePercent?: number
  onUploadClick?: () => void
}

export function LifekeeperSidebar(props: LifekeeperSidebarProps) {
  return (
    <>
      <div className="lg:hidden fixed top-1.5 left-2 z-40">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="size-11" aria-label="Open navigation">
              <Menu aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" aria-describedby={undefined} className="w-[min(20rem,90vw)] p-0 [&>[data-slot=sheet-close]]:size-11 [&>[data-slot=sheet-close]]:grid [&>[data-slot=sheet-close]]:place-items-center [&>[data-slot=sheet-close]]:top-2 [&>[data-slot=sheet-close]]:right-2">
            <SheetTitle className="sr-only">Workspace navigation</SheetTitle>
            <SidebarContent {...props} mobile />
          </SheetContent>
        </Sheet>
      </div>
      <aside className={cn("hidden lg:block w-52 xl:w-56 h-dvh shrink-0 sticky top-0", props.className)}>
        <SidebarContent {...props} />
      </aside>
    </>
  )
}

function SidebarContent({ activeItem, onItemSelect, storageFormatted, storagePercent, onUploadClick, mobile }: LifekeeperSidebarProps & { mobile?: boolean }) {
  const pathname = usePathname()
  const { user } = useUser()
  const userName = user?.fullName || user?.firstName || user?.emailAddresses?.[0]?.emailAddress?.split("@")[0]
  const attention = ["/", "/dashboard", "/overview", "/records/actions", "/records/insights"].includes(pathname)
  const activeDestination = attention ? "/records/actions"
    : pathname.startsWith("/documents") || activeItem === "all" ? "/documents"
    : pathname.startsWith("/records") || ["/reminders", "/subscriptions"].includes(pathname) ? "/records" : null

  const closeAfter = (control: React.ReactElement) =>
    mobile ? <SheetClose asChild>{control}</SheetClose> : control

  const navLink = (item: typeof primaryNav[number] | typeof lifeCategories[number] | typeof workspaceTools[number], active = false) => (
    <li key={item.href}>
      {closeAfter(
        <Link
          href={item.href}
          aria-current={active ? (pathname === item.href ? "page" : "location") : undefined}
          onClick={() => onItemSelect?.(item.label.toLowerCase())}
          className={cn(
            "flex min-h-10 items-center gap-3 rounded-md border-l-2 border-transparent px-2.5 text-sm transition-colors",
            active ? "border-primary bg-accent font-semibold text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <item.icon size={16} aria-hidden="true" className={active ? "text-primary" : undefined} />
          {item.label}
        </Link>
      )}
    </li>
  )

  return (
    <div className="flex h-full flex-col overflow-y-auto border-r border-border bg-background p-3">
      <div className="px-2 pb-4 pt-2">
        {closeAfter(
          <Link href="/records/actions" className="inline-flex min-h-9 items-center gap-2.5 rounded-md">
            <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-primary font-serif text-xl text-primary-foreground">L</span>
            <span className="font-serif text-xl">Lifekeeper</span>
          </Link>
        )}
      </div>

      <nav aria-label="Workspace">
        <ul className="space-y-0.5">{primaryNav.map(item => navLink(item, activeDestination === item.href))}</ul>
      </nav>

      <details className="group mt-4 border-t border-border pt-2"
        open={workspaceTools.some(item => pathname === item.href) || undefined}>
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted">
          Workspace tools
          <ChevronDown size={14} aria-hidden="true" className="group-open:rotate-180" />
        </summary>
        <nav aria-label="Workspace tools">
          <ul className="mt-1">{workspaceTools.map(item => navLink(item, pathname === item.href))}</ul>
        </nav>
      </details>

      <details className="group mt-1">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted">
          Document categories
          <ChevronDown size={14} aria-hidden="true" className="group-open:rotate-180" />
        </summary>
        <nav aria-label="Document categories">
          <ul className="mt-1">{lifeCategories.map(item => navLink(item))}</ul>
        </nav>
      </details>

      {onUploadClick && closeAfter(
        <Button variant="outline" className="mt-3 min-h-10 justify-start" onClick={() => {
          onUploadClick()
          onItemSelect?.("new-doc")
        }}>
          <Plus aria-hidden="true" /> Upload document
        </Button>
      )}

      <div className="mt-auto space-y-3 px-2 pt-6">
        {storageFormatted && typeof storagePercent === "number" && (
          <div className="space-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
            <div className="flex justify-between gap-2"><span>Vault storage</span><span className="tabular-nums">{storagePercent}%</span></div>
            <progress aria-label="Vault storage used" value={storagePercent} max={100} className="archive-progress block h-1 w-full" />
            <p>{storageFormatted}</p>
          </div>
        )}
        {userName && (
          <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
            {closeAfter(<Link href="/settings" className="block min-w-0 truncate rounded-md py-2 text-sm" title={userName}>{userName}</Link>)}
            <SignOutButton redirectUrl="/sign-in">
              <Button variant="ghost" size="icon" className="shrink-0" aria-label="Sign out"><LogOut aria-hidden="true" /></Button>
            </SignOutButton>
          </div>
        )}
      </div>
    </div>
  )
}
