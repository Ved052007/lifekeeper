import * as React from "react"
import { LucideIcon, FileText } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  action?: {
    label: string
    onClick?: () => void
  }
  secondaryActionLabel?: string
  onSecondaryAction?: () => void
  variant?: "card" | "dashed" | "minimal" | "muted"
}

export function EmptyState({
  icon: Icon = FileText,
  title,
  description,
  actionLabel,
  onAction,
  action,
  secondaryActionLabel,
  onSecondaryAction,
  variant = "card",
  className,
  ...props
}: EmptyStateProps) {
  const containerVariants = {
    card: "w-full border border-border bg-card shadow-subtle px-6 py-12 rounded-xl",
    dashed: "w-full border border-dashed border-border/90 bg-muted/20 px-6 py-12 rounded-xl",
    minimal: "max-w-md mx-auto p-8",
    muted: "max-w-md mx-auto p-8 bg-transparent",
  }

  const finalActionLabel = action?.label || actionLabel
  const finalOnAction = action?.onClick || onAction

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center transition-colors",
        containerVariants[variant] || containerVariants.minimal,
        className
      )}
      {...props}
    >
      <div className="flex size-12 items-center justify-center rounded-xl bg-sage/60 border border-border/60 text-forest mb-4 shadow-subtle">
        <Icon className="size-5 stroke-[1.75]" />
      </div>

      <h3 className="font-serif text-xl font-normal text-foreground mb-1.5">
        {title}
      </h3>

      <p className="text-xs text-muted-foreground leading-relaxed mb-6 font-sans max-w-md">
        {description}
      </p>

      {(finalActionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {finalActionLabel && finalOnAction && (
            <Button
              variant="forest"
              size="sm"
              onClick={finalOnAction}
              className="text-xs h-9 cursor-pointer shadow-subtle"
            >
              {finalActionLabel}
            </Button>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <Button
              variant="outline"
              size="sm"
              onClick={onSecondaryAction}
              className="text-xs h-9 cursor-pointer"
            >
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
