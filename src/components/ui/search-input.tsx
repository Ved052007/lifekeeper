import * as React from "react"
import { Search, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useSearchShortcut } from "@/hooks/use-search-shortcut"

export interface SearchInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  onClear?: () => void
  shortcut?: string
}

const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, value, onChange, onClear, shortcut, ...props }, ref) => {
    const hasValue = Boolean(value && String(value).length > 0)
    const displayShortcut = useSearchShortcut(shortcut)

    return (
      <div className="relative flex items-center w-full">
        <Search className="absolute left-3 size-4 text-muted-foreground pointer-events-none" />
        <input
          ref={ref}
          type="search"
          value={value}
          onChange={onChange}
          className={cn(
            "flex h-9 w-full rounded-md border border-border bg-card pl-9 pr-14 py-1.5 text-sm text-foreground shadow-subtle transition-all placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/25 focus-visible:border-forest/80 disabled:cursor-not-allowed disabled:opacity-50 [&::-webkit-search-cancel-button]:hidden",
            className
          )}
          {...props}
        />
        <div className="absolute right-2.5 flex items-center gap-1">
          {hasValue && onClear && (
            <button
              type="button"
              onClick={onClear}
              className="p-0.5 text-muted-foreground hover:text-foreground rounded transition-colors"
              aria-label="Clear search"
            >
              <X className="size-3.5" />
            </button>
          )}
          {displayShortcut && !hasValue && (
            <kbd className="pointer-events-none hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border border-border/80 bg-muted/60 px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
              {displayShortcut}
            </kbd>
          )}
        </div>
      </div>
    )
  }
)
SearchInput.displayName = "SearchInput"

export { SearchInput }
