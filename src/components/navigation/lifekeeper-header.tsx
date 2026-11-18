"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { NotificationPopover } from "@/components/navigation/notification-popover"
import {
  Sparkles,
  ChevronRight,
  UploadCloud,
  Lock,
  Search,
} from "lucide-react"

export interface LifekeeperHeaderProps {
  breadcrumbs?: string[]
  onSearchClick?: () => void
  onUploadClick?: () => void
  onAssistantClick?: () => void
}

export function LifekeeperHeader({
  breadcrumbs = ["Lifekeeper", "Overview"],
  onSearchClick,
  onUploadClick,
  onAssistantClick,
}: LifekeeperHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-border bg-[#FFFFFF]/90 backdrop-blur-md px-4 sm:px-6">
      {/* Left: Breadcrumbs & Security pill */}
      <div className="flex items-center gap-3 pl-10 md:pl-0">
        <nav aria-label="Breadcrumbs" className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground font-sans">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1
            return (
              <React.Fragment key={crumb}>
                {idx > 0 && <ChevronRight className="size-3 text-border" />}
                <span className={isLast ? "font-semibold text-foreground" : "hover:text-foreground transition-colors cursor-pointer"}>
                  {crumb}
                </span>
              </React.Fragment>
            )
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-1.5 px-2 py-0.5 rounded bg-sage/60 border border-border/60 text-[11px] text-forest font-medium">
          <Lock className="size-3 text-forest" />
          <span>AES-256-GCM Encrypted</span>
        </div>
      </div>

      {/* Middle: Global Search Entry Point */}
      <div className="w-full max-w-xs sm:max-w-md mx-2 sm:mx-4">
        <div
          onClick={onSearchClick}
          className="relative flex items-center w-full h-9 rounded-md border border-border bg-[#F7F6F2]/70 px-3 text-xs text-muted-foreground hover:bg-[#F7F6F2] hover:border-forest/40 transition-colors cursor-pointer group"
        >
          <Search className="size-3.5 mr-2 text-muted-foreground group-hover:text-foreground transition-colors" />
          <span className="truncate">Search policies, records, deadlines...</span>
          <kbd className="hidden sm:inline-flex ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded bg-card border border-border text-muted-foreground shadow-subtle">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* Right: Notification Area & Contextual Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Notification Area */}
        <NotificationPopover />

        {/* AI Assistant Quick Action */}
        <Link href={"/chat" as any}>
          <Button
            variant="outline"
            size="sm"
            onClick={onAssistantClick}
            className="hidden sm:inline-flex gap-1.5 text-xs h-9 border-border bg-card hover:bg-sage/40 hover:text-forest transition-colors cursor-pointer"
          >
            <Sparkles className="size-3.5 text-forest" />
            <span>Ask Assistant</span>
          </Button>
        </Link>

        {/* Contextual Quick Upload Action */}
        <Button
          variant="forest"
          size="sm"
          onClick={onUploadClick}
          className="gap-1.5 text-xs h-9 cursor-pointer shadow-subtle"
        >
          <UploadCloud className="size-4" />
          <span className="hidden sm:inline">Upload</span>
        </Button>
      </div>
    </header>
  )
}
