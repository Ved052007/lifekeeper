'use client'

import React, { useState, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  UploadCloud,
  FileText,
  FileImage,
  FileSpreadsheet,
  File,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Tag as TagIcon,
  Folder as FolderIcon,
  Plus,
} from 'lucide-react'
import { LIFE_ADMIN_CATEGORIES, resolveUploadCategory } from '@/lib/documents/categories'
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  UPLOAD_CONCURRENCY,
  fileIdentityKey,
  runWithConcurrency,
  validateClientUploadFile,
} from '@/lib/documents/batch-upload'

export interface FolderOption {
  id: string
  name: string
  color?: string | null
}

interface VaultUploadDialogProps {
  isOpen: boolean
  onClose: () => void
  onUploadSuccess: (document: any) => void
  folders?: FolderOption[]
  currentFolderId?: string | null
}

interface QueuedVaultFile {
  id: string
  file: File
  status: 'pending' | 'uploading' | 'success' | 'error'
  progress: number
  error?: string
}

export function VaultUploadDialog({
  isOpen,
  onClose,
  onUploadSuccess,
  folders = [],
  currentFolderId = null,
}: VaultUploadDialogProps) {
  const [queuedFiles, setQueuedFiles] = useState<QueuedVaultFile[]>([])
  const [category, setCategory] = useState<string>('INSURANCE')
  const [folderId, setFolderId] = useState<string>(currentFolderId || '')
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [uploadState, setUploadState] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const resetForm = () => {
    setQueuedFiles([])
    setCategory('INSURANCE')
    setFolderId(currentFolderId || '')
    setTags([])
    setTagInput('')
    setUploadState('idle')
    setErrorMessage(null)
  }

  const handleClose = () => {
    if (uploadState === 'uploading') return
    resetForm()
    onClose()
  }

  const addSelectedFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList)
    if (incoming.length === 0) return

    const existingKeys = new Set(queuedFiles.map((item) => fileIdentityKey(item.file)))
    const nextValid: QueuedVaultFile[] = []
    let firstError: string | null = null

    for (const file of incoming) {
      const error = validateClientUploadFile(file)
      if (error) {
        if (!firstError) firstError = error
        continue
      }
      const key = fileIdentityKey(file)
      if (existingKeys.has(key)) continue
      existingKeys.add(key)
      nextValid.push({
        id: `${key}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        status: 'pending',
        progress: 0,
      })
    }

    if (nextValid.length > 0) {
      setQueuedFiles((prev) => [...prev, ...nextValid])
      if (uploadState === 'error') {
        setUploadState('idle')
      }
    }
    setErrorMessage(firstError)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addSelectedFiles(e.dataTransfer.files)
    }
  }

  const removeQueuedFile = (id: string) => {
    setQueuedFiles((prev) => prev.filter((item) => item.id !== id))
  }

  const handleAddTag = () => {
    const trimmed = tagInput.trim().replace(/^#/, '')
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed])
      setTagInput('')
    }
  }

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove))
  }

  const handleKeyDownTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      handleAddTag()
    }
  }

  const uploadSingleWithXhr = (
    item: QueuedVaultFile,
    resolvedCategory: { documentType: string; tags: string[] }
  ): Promise<any> =>
    new Promise((resolve, reject) => {
      const formData = new FormData()
      formData.append('file', item.file)
      formData.append('documentType', resolvedCategory.documentType)
      if (folderId && folderId !== 'root') {
        formData.append('folderId', folderId)
      }
      if (resolvedCategory.tags.length > 0) {
        formData.append('tags', JSON.stringify(resolvedCategory.tags))
      }

      const xhr = new XMLHttpRequest()
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.max(5, Math.min(95, Math.round((event.loaded / event.total) * 95)))
          setQueuedFiles((prev) =>
            prev.map((entry) => (entry.id === item.id ? { ...entry, progress: pct } : entry))
          )
        }
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const result = JSON.parse(xhr.responseText)
            resolve(result.document || result)
          } catch {
            reject(new Error('Invalid response from upload server'))
          }
        } else {
          try {
            const errorData = JSON.parse(xhr.responseText)
            reject(new Error(errorData.error || errorData.details || `Upload failed with status ${xhr.status}`))
          } catch {
            reject(new Error(`Upload failed with status ${xhr.status}`))
          }
        }
      }

      xhr.onerror = () => {
        reject(new Error('Network error during file upload'))
      }

      xhr.open('POST', '/api/v1/documents/upload')
      xhr.send(formData)
    })

  const pendingItems = queuedFiles.filter((item) => item.status !== 'success')

  const handleUpload = async () => {
    if (pendingItems.length === 0) return

    setUploadState('uploading')
    setErrorMessage(null)

    const resolved = resolveUploadCategory(category, tags)
    let firstUploaded: any = null
    let uploadedCount = 0
    let failedCount = 0
    let firstError = ''

    await runWithConcurrency(pendingItems, UPLOAD_CONCURRENCY, async (item) => {
      setQueuedFiles((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, status: 'uploading', progress: 5, error: undefined } : entry
        )
      )

      try {
        const doc = await uploadSingleWithXhr(item, resolved)
        uploadedCount += 1
        if (!firstUploaded) firstUploaded = doc
        setQueuedFiles((prev) =>
          prev.map((entry) =>
            entry.id === item.id ? { ...entry, status: 'success', progress: 100, error: undefined } : entry
          )
        )
      } catch (err: any) {
        failedCount += 1
        const msg = err?.message || 'Failed to upload document.'
        if (!firstError) firstError = msg
        setQueuedFiles((prev) =>
          prev.map((entry) =>
            entry.id === item.id ? { ...entry, status: 'error', progress: 0, error: msg } : entry
          )
        )
      }
    })

    if (uploadedCount > 0) {
      onUploadSuccess(firstUploaded)
    }

    if (failedCount === 0) {
      setUploadState('success')
      setTimeout(() => {
        resetForm()
        onClose()
      }, 150)
      return
    }

    setUploadState('error')
    setErrorMessage(
      uploadedCount > 0
        ? `${uploadedCount} uploaded, ${failedCount} failed (${firstError}). Click Retry Upload to retry failed files.`
        : firstError || 'Failed to upload document. Please try again.'
    )
  }

  const totalProgress =
    queuedFiles.length === 0
      ? 0
      : Math.round(
          queuedFiles.reduce((sum, item) => sum + (item.status === 'success' ? 100 : item.progress), 0) /
            queuedFiles.length
        )

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase()
    if (ext === 'pdf') return <FileText className="h-6 w-6 text-rose-600 shrink-0" />
    if (['jpg', 'jpeg', 'png'].includes(ext || '')) return <FileImage className="h-6 w-6 text-forest shrink-0" />
    if (['xlsx', 'csv'].includes(ext || '')) return <FileSpreadsheet className="h-6 w-6 text-emerald-600 shrink-0" />
    return <File className="h-6 w-6 text-warm-ink/60 shrink-0" />
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[580px] max-h-[90dvh] overflow-y-auto bg-warm-white border-warm-border p-6 rounded-2xl shadow-xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl text-warm-ink">Upload to Vault</DialogTitle>
          <DialogDescription className="text-sm text-warm-ink/70">
            Securely upload single or multiple personal, financial, medical, or miscellaneous documents.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            aria-label="Document files"
            className="hidden"
            accept={ALLOWED_UPLOAD_EXTENSIONS.join(',')}
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                addSelectedFiles(e.target.files)
              }
              e.target.value = ''
            }}
          />

          {/* File Dropzone */}
          {queuedFiles.length === 0 ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-8 text-center motion-safe:transition-colors ${
                isDragging
                  ? 'border-forest bg-sage/30'
                  : 'border-warm-border hover:border-forest/50 hover:bg-sage/10 bg-warm-light/40'
              }`}
            >
              <div className="flex flex-col items-center justify-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-sage/50 flex items-center justify-center text-forest">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <div>
                  <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
                    Choose document files
                  </Button>
                  <p className="mt-2 text-sm text-warm-ink">Or drag one or multiple files here</p>
                  <p className="text-xs text-warm-ink/60 mt-1">
                    PDF, JPG, PNG, DOCX, XLSX, CSV, TXT up to 50MB each
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border rounded-xl p-3 space-y-2 ${
                isDragging ? 'border-forest bg-sage/20' : 'border-warm-border bg-warm-light/40'
              }`}
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-medium text-warm-ink">
                  {queuedFiles.length} {queuedFiles.length === 1 ? 'file' : 'files'} selected
                </span>
                {uploadState !== 'uploading' && uploadState !== 'success' && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-7 px-2 text-xs text-forest gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add more
                    </Button>
                    {queuedFiles.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setQueuedFiles([])}
                        className="h-7 px-2 text-xs text-warm-ink/60"
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="max-h-48 overflow-y-auto space-y-2">
                {queuedFiles.map((item) => (
                  <div
                    key={item.id}
                    className="border border-warm-border bg-warm-white rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center space-x-2.5 overflow-hidden">
                      {item.status === 'success' ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                      ) : item.status === 'error' ? (
                        <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
                      ) : item.status === 'uploading' ? (
                        <Loader2 className="h-5 w-5 animate-spin text-forest shrink-0" />
                      ) : (
                        getFileIcon(item.file.name)
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-warm-ink truncate">{item.file.name}</p>
                        <p className="text-[11px] text-warm-ink/60 truncate">
                          {formatFileSize(item.file.size)}
                          {item.status === 'uploading' ? ` · ${item.progress}%` : ''}
                          {item.error ? ` · ${item.error}` : ''}
                        </p>
                      </div>
                    </div>
                    {uploadState !== 'uploading' && item.status !== 'success' && (
                      <button
                        type="button"
                        onClick={() => removeQueuedFile(item.id)}
                        aria-label={`Remove ${item.file.name}`}
                        className="p-1 rounded-lg text-warm-ink/60 hover:text-warm-ink hover:bg-warm-border/40 transition-colors shrink-0"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start space-x-2 text-rose-800 text-sm">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p>{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Form Fields: Category, Folder, Tags */}
          {queuedFiles.length > 0 && uploadState !== 'uploading' && uploadState !== 'success' && (
            <div className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-medium text-warm-ink/80 mb-1.5">
                  Category Classification
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-warm-white border border-warm-border rounded-lg text-sm text-warm-ink focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest"
                >
                  {LIFE_ADMIN_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.selectLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-warm-ink/80 mb-1.5 flex items-center space-x-1.5">
                  <FolderIcon className="h-3.5 w-3.5 text-forest" />
                  <span>Destination Folder</span>
                </label>
                <select
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="w-full px-3 py-2 bg-warm-white border border-warm-border rounded-lg text-sm text-warm-ink focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest"
                >
                  <option value="">Vault Root (No folder)</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-warm-ink/80 mb-1.5 flex items-center space-x-1.5">
                  <TagIcon className="h-3.5 w-3.5 text-terracotta" />
                  <span>Tags (Press Enter to add)</span>
                </label>
                <div className="flex items-center space-x-2">
                  <Input
                    placeholder="e.g. 2026, StateFarm, Renewal"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleKeyDownTag}
                    className="text-sm bg-warm-white border-warm-border"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddTag}
                    disabled={!tagInput.trim()}
                    className="border-warm-border text-warm-ink"
                  >
                    Add
                  </Button>
                </div>
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {tags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className="bg-sage/40 text-forest border-sage px-2 py-0.5 text-xs flex items-center space-x-1"
                      >
                        <span>#{tag}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="hover:text-terracotta transition-colors ml-1"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Progress / Status Bar */}
          {uploadState !== 'idle' && (
            <div className="space-y-2 py-2">
              <div className="flex items-center justify-between text-xs text-warm-ink/80">
                <span className="flex items-center space-x-1.5">
                  {uploadState === 'uploading' && (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-forest" />
                      <span>Uploading {pendingItems.length > 1 ? `${pendingItems.length} files` : 'to encrypted vault'}...</span>
                    </>
                  )}
                  {uploadState === 'success' && (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700 font-medium">Uploaded successfully!</span>
                    </>
                  )}
                  {uploadState === 'error' && (
                    <>
                      <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                      <span className="text-rose-700 font-medium">Upload interrupted</span>
                    </>
                  )}
                </span>
                <span className="font-mono">{totalProgress}%</span>
              </div>
              <div className="w-full bg-warm-border/50 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 rounded-full ${
                    uploadState === 'error'
                      ? 'bg-rose-500'
                      : uploadState === 'success'
                      ? 'bg-emerald-600'
                      : 'bg-forest'
                  }`}
                  style={{ width: `${totalProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex items-center justify-between sm:justify-between pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={handleClose}
            disabled={uploadState === 'uploading'}
            className="text-warm-ink/70 hover:text-warm-ink"
          >
            Cancel
          </Button>

          {uploadState === 'error' ? (
            <Button
              type="button"
              variant="default"
              onClick={handleUpload}
              disabled={pendingItems.length === 0}
              className="bg-forest text-warm-white hover:bg-forest/90"
            >
              Retry Upload
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              onClick={handleUpload}
              disabled={pendingItems.length === 0 || uploadState === 'uploading' || uploadState === 'success'}
              className="bg-forest text-warm-white hover:bg-forest/90 px-5"
            >
              {uploadState === 'uploading' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : uploadState === 'success' ? (
                'Saved'
              ) : pendingItems.length > 1 ? (
                `Upload ${pendingItems.length} Files`
              ) : (
                'Upload to Vault'
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
