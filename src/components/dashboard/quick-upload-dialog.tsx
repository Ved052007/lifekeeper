"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  ShieldCheck,
  HeartPulse,
  Scale,
  Landmark,
  Users,
  Car,
  Receipt,
  Briefcase,
  Layers,
  UploadCloud,
  FileText,
  CheckCircle2,
  X,
  AlertCircle,
  Plus,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { resolveUploadCategory } from "@/lib/documents/categories"
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  UPLOAD_CONCURRENCY,
  defaultDocumentTitle,
  fileIdentityKey,
  runWithConcurrency,
  validateClientUploadFile,
} from "@/lib/documents/batch-upload"

export interface QuickUploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

interface QueuedQuickFile {
  id: string
  file: File
  title: string
  status: "pending" | "uploading" | "success" | "error"
  error?: string
}

const CATEGORIES = [
  { id: "INSURANCE", label: "Insurance", icon: ShieldCheck, desc: "Auto, Home, Health, Life" },
  { id: "HEALTH_MEDICAL", label: "Health & Medical", icon: HeartPulse, desc: "Lab work, prescriptions" },
  { id: "LEGAL_ESTATE", label: "Legal & Estate", icon: Scale, desc: "Wills, trusts, directives" },
  { id: "TAXES_FINANCE", label: "Taxes & Finance", icon: Landmark, desc: "Returns, 1099, investments" },
  { id: "FAMILY_IDENTITY", label: "Family & Vital", icon: Users, desc: "Passports, birth certs" },
  { id: "PROPERTY_VEHICLE", label: "Property & Vehicle", icon: Car, desc: "Mortgage, deed, titles" },
  { id: "RECEIPTS_WARRANTIES", label: "Warranties", icon: Receipt, desc: "Purchases, guarantees" },
  { id: "EMPLOYMENT_CAREER", label: "Employment", icon: Briefcase, desc: "Contracts, benefits" },
  { id: "MISCELLANEOUS", label: "Miscellaneous", icon: Layers, desc: "General notes & items" },
  { id: "OTHER", label: "Other", icon: FileText, desc: "Any other records" },
]

export function QuickUploadDialog({
  open,
  onOpenChange,
  onSuccess,
}: QuickUploadDialogProps) {
  const [selectedCategory, setSelectedCategory] = React.useState<string>("INSURANCE")
  const [draftTitle, setDraftTitle] = React.useState("")
  const [queuedFiles, setQueuedFiles] = React.useState<QueuedQuickFile[]>([])
  const [isDragging, setIsDragging] = React.useState(false)
  const [isUploading, setIsUploading] = React.useState(false)
  const [statusMessage, setStatusMessage] = React.useState<{ type: "success" | "error"; text: string } | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const addSelectedFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList)
    if (incoming.length === 0) return

    const errors: string[] = []
    const validNew: QueuedQuickFile[] = []
    const existingKeys = new Set(queuedFiles.map((item) => fileIdentityKey(item.file)))

    for (const file of incoming) {
      const validationError = validateClientUploadFile(file)
      if (validationError) {
        errors.push(validationError)
        continue
      }
      const key = fileIdentityKey(file)
      if (existingKeys.has(key)) continue
      existingKeys.add(key)
      validNew.push({
        id: `${key}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        title:
          queuedFiles.length === 0 && incoming.length === 1 && draftTitle.trim()
            ? draftTitle.trim()
            : defaultDocumentTitle(file.name),
        status: "pending",
      })
    }

    if (validNew.length > 0) {
      setQueuedFiles((prev) => [...prev, ...validNew])
      if (queuedFiles.length === 0 && validNew.length === 1 && !draftTitle.trim()) {
        setDraftTitle(validNew[0].title)
      }
    }

    if (errors.length > 0) {
      setStatusMessage({ type: "error", text: errors[0] })
    } else {
      setStatusMessage(null)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addSelectedFiles(e.target.files)
    }
    e.target.value = ""
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addSelectedFiles(e.dataTransfer.files)
    }
  }

  const removeQueuedFile = (id: string) => {
    setQueuedFiles((prev) => {
      const next = prev.filter((item) => item.id !== id)
      if (next.length === 0) {
        setDraftTitle("")
      } else if (next.length === 1) {
        setDraftTitle(next[0].title)
      }
      return next
    })
  }

  const updateQueuedTitle = (id: string, title: string) => {
    setQueuedFiles((prev) => prev.map((item) => (item.id === id ? { ...item, title } : item)))
  }

  const pendingItems = queuedFiles.filter((item) => item.status !== "success")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pendingItems.length === 0) {
      setStatusMessage({ type: "error", text: "Please select at least one file to upload into your vault." })
      return
    }

    setIsUploading(true)
    setStatusMessage(null)

    const { documentType, tags } = resolveUploadCategory(selectedCategory)
    let uploadedCount = 0
    let failedCount = 0
    let firstError = ""

    await runWithConcurrency(pendingItems, UPLOAD_CONCURRENCY, async (item) => {
      setQueuedFiles((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, status: "uploading", error: undefined } : entry
        )
      )

      try {
        const formData = new FormData()
        formData.append("file", item.file)
        const resolvedTitle =
          queuedFiles.length === 1
            ? draftTitle.trim() || item.title.trim() || item.file.name
            : item.title.trim() || item.file.name
        formData.append("name", resolvedTitle)
        formData.append("documentType", documentType)
        if (tags.length > 0) {
          formData.append("tags", JSON.stringify(tags))
        }

        const response = await fetch("/api/v1/documents/upload", {
          method: "POST",
          body: formData,
        })

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.error || `Upload failed with status ${response.status}`)
        }

        uploadedCount += 1
        setQueuedFiles((prev) =>
          prev.map((entry) =>
            entry.id === item.id ? { ...entry, status: "success", error: undefined } : entry
          )
        )
      } catch (err: any) {
        failedCount += 1
        const msg = err?.message || "Unable to upload document."
        if (!firstError) firstError = msg
        setQueuedFiles((prev) =>
          prev.map((entry) =>
            entry.id === item.id ? { ...entry, status: "error", error: msg } : entry
          )
        )
      }
    })

    if (uploadedCount > 0 && onSuccess) {
      onSuccess()
    }

    if (failedCount === 0) {
      setStatusMessage({
        type: "success",
        text:
          uploadedCount === 1
            ? "Document deposited securely into your vault!"
            : `${uploadedCount} documents deposited securely into your vault!`,
      })
      setTimeout(() => {
        setIsUploading(false)
        setQueuedFiles([])
        setDraftTitle("")
        setStatusMessage(null)
        onOpenChange(false)
      }, 150)
      return
    }

    setIsUploading(false)
    setStatusMessage({
      type: "error",
      text:
        uploadedCount > 0
          ? `${uploadedCount} uploaded, ${failedCount} failed (${firstError}). Click Deposit to retry failed files.`
          : firstError || "Unable to upload document. Please ensure you are signed in.",
    })
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (isUploading) return
    if (!nextOpen) {
      setQueuedFiles([])
      setDraftTitle("")
      setStatusMessage(null)
    }
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto p-0 gap-0 bg-card border-border rounded-xl">
        <div className="p-6 pb-4 border-b border-border/80 bg-card">
          <DialogTitle className="font-serif text-2xl font-normal text-foreground">
            Deposit Life Document
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1 font-sans">
            Add policies, deeds, receipts, or other personal files to your vault. Select one or multiple files at once.
          </DialogDescription>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {statusMessage && (
            <div
              role="alert"
              className={cn(
                "p-3 rounded-lg text-xs flex items-center gap-2",
                statusMessage.type === "success"
                  ? "bg-sage text-forest border border-forest/30"
                  : "bg-terracotta/10 text-terracotta border border-terracotta/30"
              )}
            >
              {statusMessage.type === "success" ? (
                <CheckCircle2 className="size-4 shrink-0 text-forest" />
              ) : (
                <AlertCircle className="size-4 shrink-0 text-terracotta" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Life Category Selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground tracking-wide uppercase font-sans">
              1. Life Administration Domain
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon
                const isSelected = selectedCategory === cat.id
                return (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    disabled={isUploading}
                    className={cn(
                      "flex flex-col items-start p-2.5 rounded-lg border text-left transition-all cursor-pointer",
                      isSelected
                        ? "bg-sage/70 border-forest text-forest font-semibold shadow-subtle ring-1 ring-forest/30"
                        : "bg-card border-border hover:bg-muted/60 text-foreground"
                    )}
                  >
                    <Icon className={cn("size-4 mb-1.5", isSelected ? "text-forest" : "text-muted-foreground")} />
                    <span className="text-xs font-medium leading-tight">{cat.label}</span>
                    <span className="text-[10px] text-muted-foreground leading-none mt-1 truncate w-full">{cat.desc}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Document Title (single file) */}
          {queuedFiles.length <= 1 && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground tracking-wide uppercase font-sans">
                2. Document Title
              </label>
              <Input
                value={draftTitle}
                onChange={(e) => {
                  const val = e.target.value
                  setDraftTitle(val)
                  if (queuedFiles.length === 1) {
                    updateQueuedTitle(queuedFiles[0].id, val)
                  }
                }}
                disabled={isUploading}
                placeholder="e.g. State Farm Homeowners Policy 2026"
                className="h-10 text-xs bg-background"
              />
            </div>
          )}

          {/* Drag & Drop Multi-File Zone */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-foreground tracking-wide uppercase font-sans">
                {queuedFiles.length <= 1
                  ? "3. Select Files (PDF, DOCX, PNG, JPG up to 50MB each)"
                  : `2. Selected Files (${queuedFiles.length})`}
              </label>
              {queuedFiles.length > 0 && !isUploading && (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-7 px-2 text-xs text-forest hover:text-forest/80 gap-1"
                  >
                    <Plus className="size-3.5" /> Add more
                  </Button>
                  {queuedFiles.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setQueuedFiles([])
                        setDraftTitle("")
                        setStatusMessage(null)
                      }}
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Clear all
                    </Button>
                  )}
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              aria-label="Select document files"
              onChange={handleFileChange}
              accept={ALLOWED_UPLOAD_EXTENSIONS.join(",")}
              className="hidden"
            />

            <div
              onClick={() => {
                if (!isUploading && queuedFiles.length === 0) {
                  fileInputRef.current?.click()
                }
              }}
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                "border-2 border-dashed rounded-lg p-4 text-center transition-colors bg-muted/40",
                queuedFiles.length === 0 && "cursor-pointer hover:bg-muted/60",
                isDragging
                  ? "border-forest bg-sage/30"
                  : queuedFiles.length > 0
                  ? "border-forest/40 bg-sage/20"
                  : "border-border hover:border-forest/40"
              )}
            >
              {queuedFiles.length > 0 ? (
                <div className="space-y-2 max-h-52 overflow-y-auto text-left">
                  {queuedFiles.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-md bg-card border border-border"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {item.status === "success" ? (
                          <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                        ) : item.status === "error" ? (
                          <AlertCircle className="size-4 text-terracotta shrink-0" />
                        ) : item.status === "uploading" ? (
                          <span className="size-4 border-2 border-forest/40 border-t-forest rounded-full animate-spin shrink-0" />
                        ) : (
                          <FileText className="size-4 text-forest shrink-0" />
                        )}

                        <div className="min-w-0 flex-1 space-y-1">
                          {queuedFiles.length > 1 && item.status !== "success" && !isUploading ? (
                            <Input
                              value={item.title}
                              onChange={(e) => updateQueuedTitle(item.id, e.target.value)}
                              aria-label={`Title for ${item.file.name}`}
                              className="h-7 text-xs bg-background"
                            />
                          ) : (
                            <p className="text-xs font-medium text-foreground truncate">{item.title || item.file.name}</p>
                          )}
                          <p className="text-[10px] text-muted-foreground font-mono truncate">
                            {item.file.name} · {Math.max(1, Math.round(item.file.size / 1024))} KB
                            {item.error ? ` · ${item.error}` : ""}
                          </p>
                        </div>
                      </div>

                      {!isUploading && item.status !== "success" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove ${item.file.name}`}
                          className="size-7 p-0 shrink-0"
                          onClick={(e) => {
                            e.stopPropagation()
                            removeQueuedFile(item.id)
                          }}
                        >
                          <X className="size-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  {!isUploading && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                      Drop more files here or click to browse
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center space-y-1 py-2">
                  <UploadCloud className="size-7 text-muted-foreground mb-1" />
                  <p className="text-xs font-medium text-foreground">Click to browse or drop files here</p>
                  <p className="text-[11px] text-muted-foreground">Upload single or multiple files into your private vault.</p>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="pt-2 border-t border-border/80 flex items-center justify-between sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleOpenChange(false)}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="forest"
              size="sm"
              disabled={isUploading || pendingItems.length === 0}
              className="gap-1.5"
            >
              {isUploading ? (
                <>
                  <span className="size-3.5 border-2 border-white/60 border-t-white rounded-full animate-spin" />
                  <span>Uploading to vault…</span>
                </>
              ) : (
                <>
                  <UploadCloud className="size-3.5" />
                  <span>
                    {pendingItems.length > 1
                      ? `Deposit ${pendingItems.length} Files`
                      : queuedFiles.some((f) => f.status === "error")
                      ? "Retry Upload"
                      : "Deposit to Vault"}
                  </span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
