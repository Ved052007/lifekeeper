"use client"

import * as React from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { UserButton } from "@clerk/nextjs"
import { Button } from "@/components/ui/button"
import { NotificationPopover } from "@/components/navigation/notification-popover"
import { useSearchShortcut } from "@/hooks/use-search-shortcut"
import { ChevronRight, Plus, Search, Sun, Moon } from "lucide-react"
import type { DashboardOverviewResponse } from "@/lib/queries/dashboard-overview"

interface LifekeeperHeaderProps {
  breadcrumbs?: string[]
  onSearchClick?: () => void
  onUploadClick?: () => void
  searchButtonRef?: React.Ref<HTMLButtonElement>
  upcomingActivity?: DashboardOverviewResponse['upcomingActivity']
  updatedAt?: number
}

const emptySubscribe = () => () => {}

export function LifekeeperHeader({
  breadcrumbs = ["Lifekeeper", "Overview"],
  onSearchClick,
  onUploadClick,
  searchButtonRef,
  upcomingActivity,
  updatedAt,
}: LifekeeperHeaderProps) {
  const { resolvedTheme, setTheme } = useTheme()
  const mounted = React.useSyncExternalStore(emptySubscribe, () => true, () => false)
  const isDark = mounted && resolvedTheme === "dark"
  const searchShortcut = useSearchShortcut()

  function toggleTheme() {
    const next = isDark ? "light" : "dark"
    setTheme(next)
    try { localStorage.setItem("lifekeeper_theme", next) } catch {}
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 min-w-0 items-center gap-1.5 border-b border-border bg-card pl-14 pr-2 sm:gap-3 sm:pr-4 lg:px-6">
      <nav aria-label="Breadcrumb" className="mr-auto min-w-0 text-sm">
        <ol className="flex min-w-0 items-center gap-2">
          {breadcrumbs.map((crumb, index) => {
            const last = index === breadcrumbs.length - 1
            return (
              <li key={index} className={last ? "flex min-w-0 items-center gap-2 font-semibold" : "hidden shrink-0 items-center gap-2 text-muted-foreground xl:flex"} aria-current={last ? "page" : undefined}>
                {index > 0 && <ChevronRight size={12} aria-hidden="true" className="hidden shrink-0 xl:block" />}
                {index === 0 && !last
                  ? <Link href="/dashboard" className="hover:underline">{crumb}</Link>
                  : <span className="truncate">{crumb}</span>}
              </li>
            )
          })}
        </ol>
      </nav>

      <Button ref={searchButtonRef} type="button" variant="outline" onClick={onSearchClick} aria-label="Open global search" aria-haspopup="dialog" className="size-11 shrink-0 gap-2 px-0 shadow-none sm:h-9 sm:w-auto sm:px-3">
        <Search aria-hidden="true" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="hidden rounded border border-border px-1 text-xs text-muted-foreground lg:inline">{searchShortcut}</kbd>
      </Button>
      <Button type="button" variant="ghost" size="icon" onClick={toggleTheme} className="size-9 shrink-0" aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}>
        {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
      </Button>
      <NotificationPopover upcomingActivity={upcomingActivity} updatedAt={updatedAt} />
      <Button type="button" variant="default" onClick={onUploadClick} aria-label="Upload document" className="size-11 shrink-0 px-0 shadow-none sm:h-9 sm:w-auto sm:px-3">
        <Plus aria-hidden="true" />
        <span className="hidden sm:inline">Upload</span>
      </Button>
      <div className="shrink-0 empty:hidden">
        <UserButton appearance={{ elements: { avatarBox: "size-8 border border-border" } }} />
      </div>
    </header>
  )
}
