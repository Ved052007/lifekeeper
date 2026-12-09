'use client'

import { useEffect } from 'react'

const RELOAD_THROTTLE_KEY = 'lifekeeper:chunk-reload-at'
const RELOAD_COOLDOWN_MS = 10_000

/** Return true only for same-origin Next.js bundle chunk errors, never third-party scripts or workers. */
export function shouldReloadForChunkError(error: unknown, currentOrigin?: string): boolean {
  if (!error) return false
  const text =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'string'
        ? error
        : String(error)

  if (!text) return false

  const urlMatch = text.match(/https?:\/\/[^\s"'()]+/i)
  if (urlMatch) {
    try {
      const parsed = new URL(urlMatch[0])
      if (currentOrigin && parsed.origin !== currentOrigin) {
        return false
      }
      if (!parsed.pathname.includes('/_next/')) {
        return false
      }
    } catch {
      return false
    }
  }

  if (text.includes('ChunkLoadError') || text.includes('Loading chunk ')) {
    return true
  }

  if (text.includes('Failed to fetch dynamically imported module')) {
    return text.includes('/_next/')
  }

  return false
}

function reloadOnceWithCooldown() {
  try {
    const now = Date.now()
    const last = Number(window.sessionStorage.getItem(RELOAD_THROTTLE_KEY) || '0')
    if (Number.isFinite(last) && now - last < RELOAD_COOLDOWN_MS) {
      return
    }
    window.sessionStorage.setItem(RELOAD_THROTTLE_KEY, String(now))
  } catch {
    // Ignore storage unavailability in strict privacy contexts
  }
  window.location.reload()
}

export function ChunkErrorHandler() {
  useEffect(() => {
    const attemptReload = (error: unknown) => {
      if (shouldReloadForChunkError(error, window.location.origin)) {
        console.warn('Chunk loading error detected, reloading page...', error)
        reloadOnceWithCooldown()
      }
    }

    const handleError = (event: ErrorEvent) => {
      attemptReload(event.error || event.message)
    }

    const handleRejection = (event: PromiseRejectionEvent) => {
      attemptReload(event.reason)
    }

    window.addEventListener('error', handleError)
    window.addEventListener('unhandledrejection', handleRejection)

    return () => {
      window.removeEventListener('error', handleError)
      window.removeEventListener('unhandledrejection', handleRejection)
    }
  }, [])

  return null
}
