'use client'

import React from 'react'

export interface ErrorFallbackProps {
  error: Error
  resetError: () => void
  retryCount: number
  maxRetries: number
  errorId: string
  feature?: string
}

export interface GlobalErrorBoundaryProps {
  children: React.ReactNode
  level?: 'app' | 'page' | 'section' | 'component'
  feature?: string
  enableRetry?: boolean
  maxRetries?: number
  fallback?: React.ComponentType<ErrorFallbackProps>
  onError?: (error: Error, errorInfo: React.ErrorInfo, errorId: string) => void
}

interface GlobalErrorBoundaryState {
  hasError: boolean
  error: Error | null
  retryCount: number
  errorId: string
}

export class GlobalErrorBoundary extends React.Component<
  GlobalErrorBoundaryProps,
  GlobalErrorBoundaryState
> {
  constructor(props: GlobalErrorBoundaryProps) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      retryCount: 0,
      errorId: '',
    }
  }

  static getDerivedStateFromError(error: Error): Partial<GlobalErrorBoundaryState> {
    return {
      hasError: true,
      error,
      errorId: `err_${Date.now().toString(36)}`,
    }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    const errorId = this.state.errorId || `err_${Date.now().toString(36)}`
    this.props.onError?.(error, errorInfo, errorId)
  }

  resetError = (): void => {
    const maxRetries = this.props.maxRetries ?? 3
    if (this.props.enableRetry !== false && this.state.retryCount < maxRetries) {
      this.setState((prev) => ({
        hasError: false,
        error: null,
        retryCount: prev.retryCount + 1,
      }))
    } else {
      this.setState({ hasError: false, error: null })
    }
  }

  render(): React.ReactNode {
    if (this.state.hasError && this.state.error) {
      const Fallback = this.props.fallback
      if (Fallback) {
        return (
          <Fallback
            error={this.state.error}
            resetError={this.resetError}
            retryCount={this.state.retryCount}
            maxRetries={this.props.maxRetries ?? 3}
            errorId={this.state.errorId}
            feature={this.props.feature}
          />
        )
      }

      return (
        <div className="p-6 rounded-xl border border-border bg-card text-card-foreground space-y-3">
          <h3 className="text-base font-semibold">Something went wrong</h3>
          <p className="text-sm text-muted-foreground">{this.state.error.message}</p>
          <button
            type="button"
            onClick={this.resetError}
            className="px-3 py-1.5 text-xs font-medium rounded-md bg-forest text-white"
          >
            Try Again
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

export const ErrorBoundary = GlobalErrorBoundary
export default GlobalErrorBoundary
