import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-forest/30 focus:ring-offset-1 tracking-wide",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground",
        forest:
          "border-transparent bg-forest text-forest-foreground",
        sage:
          "border-border/80 bg-sage text-sage-foreground",
        terracotta:
          "border-transparent bg-terracotta text-terracotta-foreground",
        secondary:
          "border-border/60 bg-secondary text-secondary-foreground",
        neutral:
          "border-border bg-muted/80 text-foreground",
        outline:
          "border-border bg-card text-foreground",
        destructive:
          "border-transparent bg-destructive/15 text-destructive border-destructive/20",
        success:
          "border-transparent bg-forest/15 text-forest border-forest/20",
        warning:
          "border-transparent bg-terracotta/15 text-terracotta border-terracotta/20",
        // Life admin status badges
        active:
          "bg-forest/10 text-forest border-forest/25 font-semibold",
        pending:
          "bg-terracotta/10 text-terracotta border-terracotta/25 font-semibold",
        archived:
          "bg-muted text-muted-foreground border-border font-normal",
        // Legacy compatibility
        "match-excellent": "bg-forest text-forest-foreground",
        "match-good": "bg-sage text-sage-foreground border-border",
        "match-fair": "bg-terracotta/20 text-terracotta border-terracotta/30",
        "match-poor": "bg-muted text-muted-foreground border-border",
      },
      size: {
        sm: "px-2 py-0.5 text-[11px]",
        md: "px-2.5 py-0.5 text-xs",
        lg: "px-3 py-1 text-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "sm",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant, size }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
