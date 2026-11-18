import * as React from "react"
import { cn } from "@/lib/utils"

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  width?: string | number
  height?: string | number
  variant?: 'text' | 'circular' | 'rectangular' | 'avatar' | 'button' | 'line' | 'card'
  animation?: boolean | 'pulse' | 'shimmer'
}

function Skeleton({
  className,
  width,
  height,
  variant = 'rectangular',
  animation = 'pulse',
  style,
  ...props
}: SkeletonProps) {
  const variantClasses = {
    text: 'rounded h-4',
    line: 'rounded h-3',
    circular: 'rounded-full',
    rectangular: 'rounded-md',
    avatar: 'rounded-full w-10 h-10',
    button: 'rounded-md h-9 w-24',
    card: 'rounded-lg border border-border/60 p-6',
  }

  const animationClasses = {
    pulse: 'animate-pulse bg-muted/80',
    shimmer: 'relative overflow-hidden bg-muted/70 before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_2s_infinite] before:bg-gradient-to-r before:from-transparent before:via-white/40 before:to-transparent',
  }

  const combinedStyle = {
    width: typeof width === 'number' ? `${width}px` : width,
    height: typeof height === 'number' ? `${height}px` : height,
    ...style,
  }

  const selectedAnimation = animation === false ? 'bg-muted/80' : animationClasses[animation === true ? 'pulse' : animation]

  return (
    <div
      className={cn(
        variantClasses[variant],
        selectedAnimation,
        className
      )}
      style={combinedStyle}
      {...props}
    />
  )
}

export { Skeleton }
