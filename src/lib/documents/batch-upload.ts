export const MAX_VAULT_UPLOAD_BYTES = 50 * 1024 * 1024
export const UPLOAD_CONCURRENCY = 3

export const ALLOWED_UPLOAD_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.doc',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
  '.xlsx',
  '.csv',
] as const

const ALLOWED_EXTENSION_SET = new Set<string>(ALLOWED_UPLOAD_EXTENSIONS)

export function validateClientUploadFile(file: File): string | null {
  if (file.size === 0) {
    return `"${file.name}" is empty.`
  }
  if (file.size > MAX_VAULT_UPLOAD_BYTES) {
    return `"${file.name}" (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 50 MB limit.`
  }
  const dotIndex = file.name.lastIndexOf('.')
  const ext = dotIndex >= 0 ? file.name.slice(dotIndex).toLowerCase() : ''
  if (!ALLOWED_EXTENSION_SET.has(ext)) {
    return `"${file.name}" uses an unsupported format (${ext || 'unknown'}). Allowed: PDF, DOCX, DOC, TXT, PNG, JPG, XLSX, CSV.`
  }
  return null
}

export function fileIdentityKey(file: File): string {
  return `${file.name}::${file.size}::${file.lastModified}`
}

export function defaultDocumentTitle(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '') || fileName
}

export async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  if (items.length === 0) return
  let nextIndex = 0
  const workerCount = Math.max(1, Math.min(concurrency, items.length))
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const currentIndex = nextIndex
        nextIndex += 1
        await worker(items[currentIndex], currentIndex)
      }
    })
  )
}
