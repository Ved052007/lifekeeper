'use client'

import React, { useState, useRef, useCallback } from 'react'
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
  Folder as FolderIcon
} from 'lucide-react'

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

const CATEGORIES = [
  { value: 'INSURANCE', label: 'Insurance (Health, Auto, Home, Life)' },
  { value: 'HEALTH_MEDICAL', label: 'Health & Medical (Records, Rx, Labs)' },
  { value: 'LEGAL_ESTATE', label: 'Legal & Estate (Wills, Deeds, Contracts)' },
  { value: 'TAXES_FINANCE', label: 'Taxes & Finance (W2, 1099, Returns)' },
  { value: 'FAMILY_IDENTITY', label: 'Family & Identity (Passports, IDs, Vital)' },
  { value: 'PROPERTY_VEHICLE', label: 'Property & Vehicle (Title, Leases)' },
  { value: 'RECEIPTS_WARRANTIES', label: 'Receipts & Warranties (Electronics, Appliances)' },
  { value: 'EMPLOYMENT_CAREER', label: 'Employment & Career (Offers, Resumes)' },
  { value: 'OTHER', label: 'General / Other' },
]

const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.docx', '.xlsx', '.txt', '.csv']

export function VaultUploadDialog({
  isOpen,
  onClose,
  onUploadSuccess,
  folders = [],
  currentFolderId = null,
}: VaultUploadDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [category, setCategory] = useState<string>('INSURANCE')
  const [folderId, setFolderId] = useState<string>(currentFolderId || '')
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [uploadState, setUploadState] = useState<'idle' | 'uploading' | 'processing' | 'success' | 'error'>('idle')
  const [progress, setProgress] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const resetForm = () => {
    setSelectedFile(null)
    setCategory('INSURANCE')
    setFolderId(currentFolderId || '')
    setTags([])
    setTagInput('')
    setUploadState('idle')
    setProgress(0)
    setErrorMessage(null)
  }

  const handleClose = () => {
    if (uploadState === 'uploading' || uploadState === 'processing') return
    resetForm()
    onClose()
  }

  const validateFile = (file: File): string | null => {
    if (file.size > MAX_FILE_SIZE) {
      return `File size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds the 50MB limit.`
    }
    const ext = '.' + file.name.split('.').pop()?.toLowerCase()
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return `File type ${ext} is not supported. Please upload PDF, JPG, PNG, DOCX, XLSX, CSV, or TXT.`
    }
    return null
  }

  const onFileSelected = (file: File) => {
    const error = validateFile(file)
    if (error) {
      setErrorMessage(error)
      setSelectedFile(null)
      return
    }
    setErrorMessage(null)
    setSelectedFile(file)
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
      onFileSelected(e.dataTransfer.files[0])
    }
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

  const handleUpload = async () => {
    if (!selectedFile) return

    setUploadState('uploading')
    setProgress(5)
    setErrorMessage(null)

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      formData.append('documentType', category)
      if (folderId && folderId !== 'root') {
        formData.append('folderId', folderId)
      }
      if (tags.length > 0) {
        formData.append('tags', JSON.stringify(tags))
      }

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest()

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percentComplete = Math.round((event.loaded / event.total) * 90)
            setProgress(Math.max(5, Math.min(90, percentComplete)))
          }
        }

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const result = JSON.parse(xhr.responseText)
              setUploadState('processing')
              setProgress(95)

              setTimeout(() => {
                setUploadState('success')
                setProgress(100)
                setTimeout(() => {
                  onUploadSuccess(result.document || result)
                  handleClose()
                  resolve()
                }, 600)
              }, 400)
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
    } catch (err: any) {
      console.error('Upload error:', err)
      setUploadState('error')
      setErrorMessage(err.message || 'Failed to upload document. Please try again.')
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase()
    if (ext === 'pdf') return <FileText className="h-8 w-8 text-rose-600" />
    if (['jpg', 'jpeg', 'png'].includes(ext || '')) return <FileImage className="h-8 w-8 text-forest" />
    if (['xlsx', 'csv'].includes(ext || '')) return <FileSpreadsheet className="h-8 w-8 text-emerald-600" />
    return <File className="h-8 w-8 text-warm-ink/60" />
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[560px] bg-warm-white border-warm-border p-6 shadow-xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl text-warm-ink">Upload to Vault</DialogTitle>
          <DialogDescription className="text-sm text-warm-ink/70">
            Securely upload personal, financial, medical, or estate documents. Files are stored in your encrypted private vault.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* File Dropzone */}
          {!selectedFile ? (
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
              <input
                ref={fileInputRef}
                type="file"
                aria-label="Document file"
                className="hidden"
                accept={ALLOWED_EXTENSIONS.join(',')}
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    onFileSelected(e.target.files[0])
                  }
                }}
              />
              <div className="flex flex-col items-center justify-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-sage/50 flex items-center justify-center text-forest">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <div>
                  <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>Choose a document file</Button>
                  <p className="mt-2 text-sm text-warm-ink">Or drag a document here</p>
                  <p className="text-xs text-warm-ink/60 mt-1">
                    PDF, JPG, PNG, DOCX, XLSX, CSV, TXT up to 50MB
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-warm-border bg-warm-light/40 rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center space-x-3 overflow-hidden">
                {getFileIcon(selectedFile.name)}
                <div className="truncate">
                  <p className="text-sm font-medium text-warm-ink truncate">{selectedFile.name}</p>
                  <p className="text-xs text-warm-ink/60">{formatFileSize(selectedFile.size)}</p>
                </div>
              </div>
              {uploadState === 'idle' && (
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  aria-label="Remove selected file"
                  className="p-1.5 rounded-lg text-warm-ink/60 hover:text-warm-ink hover:bg-warm-border/40 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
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
          {selectedFile && uploadState === 'idle' && (
            <div className="space-y-4 pt-1">
              {/* Category */}
              <div>
                <label className="block text-xs font-medium text-warm-ink/80 mb-1.5">
                  Category Classification
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-warm-white border border-warm-border rounded-lg text-sm text-warm-ink focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Folder */}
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

              {/* Tags */}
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
                      <span>Uploading to encrypted vault...</span>
                    </>
                  )}
                  {uploadState === 'processing' && (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-terracotta" />
                      <span>Indexing document content & metadata...</span>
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
                <span className="font-mono">{progress}%</span>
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
                  style={{ width: `${progress}%` }}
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
            disabled={uploadState === 'uploading' || uploadState === 'processing'}
            className="text-warm-ink/70 hover:text-warm-ink"
          >
            Cancel
          </Button>

          {uploadState === 'error' ? (
            <Button
              type="button"
              variant="default"
              onClick={handleUpload}
              className="bg-forest text-warm-white hover:bg-forest/90"
            >
              Retry Upload
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              onClick={handleUpload}
              disabled={!selectedFile || uploadState === 'uploading' || uploadState === 'processing' || uploadState === 'success'}
              className="bg-forest text-warm-white hover:bg-forest/90 px-5"
            >
              {uploadState === 'uploading' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : uploadState === 'processing' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : uploadState === 'success' ? (
                'Saved'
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
