"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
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
  UploadCloud,
  FileText,
  CheckCircle2,
  X,
  AlertCircle,
} from "lucide-react"
import { cn } from "@/lib/utils"

export interface QuickUploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

const CATEGORIES = [
  { id: "INSURANCE", label: "Insurance", icon: ShieldCheck, desc: "Auto, Home, Health, Life" },
  { id: "HEALTH_MEDICAL", label: "Health & Medical", icon: HeartPulse, desc: "Lab work, prescriptions" },
  { id: "LEGAL_ESTATE", label: "Legal & Estate", icon: Scale, desc: "Wills, trusts, directives" },
  { id: "TAXES_FINANCE", label: "Taxes & Finance", icon: Landmark, desc: "Returns, 1099, investments" },
  { id: "FAMILY_IDENTITY", label: "Family & Vital", icon: Users, desc: "Passports, birth certificates" },
  { id: "PROPERTY_VEHICLE", label: "Property & Vehicle", icon: Car, desc: "Mortgage, deed, titles" },
  { id: "RECEIPTS_WARRANTIES", label: "Warranties", icon: Receipt, desc: "Major purchases, guarantees" },
  { id: "EMPLOYMENT_CAREER", label: "Employment", icon: Briefcase, desc: "Contracts, benefits" },
]

export function QuickUploadDialog({
  open,
  onOpenChange,
  onSuccess,
}: QuickUploadDialogProps) {
  const [selectedCategory, setSelectedCategory] = React.useState<string>("INSURANCE")
  const [documentTitle, setDocumentTitle] = React.useState("")
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [isUploading, setIsUploading] = React.useState(false)
  const [statusMessage, setStatusMessage] = React.useState<{ type: "success" | "error"; text: string } | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const validateSelectedFile = (file: File): string | null => {
    const maxBytes = 50 * 1024 * 1024
    if (file.size > maxBytes) {
      return "File exceeds 50MB size limit."
    }
    const ext = file.name.split(".").pop()?.toLowerCase() || ""
    const allowedExts = ["pdf", "docx", "doc", "txt", "png", "jpg", "jpeg", "xlsx", "csv"]
    if (!allowedExts.includes(ext)) {
      return `Unsupported file format (.${ext || "unknown"}). Please select PDF, DOCX, PNG, JPG, XLSX, CSV, or TXT.`
    }
    return null
  }

  const applySelectedFile = (file: File) => {
    const validationError = validateSelectedFile(file)
    if (validationError) {
      setSelectedFile(null)
      setStatusMessage({ type: "error", text: validationError })
      return
    }
    setStatusMessage(null)
    setSelectedFile(file)
    if (!documentTitle) {
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "")
      setDocumentTitle(nameWithoutExt)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      applySelectedFile(e.target.files[0])
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      applySelectedFile(e.dataTransfer.files[0])
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFile) {
      setStatusMessage({ type: "error", text: "Please select a file to upload into your vault." })
      return
    }

    setIsUploading(true)
    setStatusMessage(null)

    try {
      // Create FormData to submit to upload endpoint
      const formData = new FormData()
      formData.append("file", selectedFile)
      formData.append("name", documentTitle.trim() || selectedFile.name || "Untitled Life Record")
      formData.append("documentType", selectedCategory)

      const response = await fetch("/api/v1/documents/upload", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        // If upload endpoint requires auth or returns error, handle gracefully
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || `Upload failed with status ${response.status}`)
      }

      setStatusMessage({ type: "success", text: "Document deposited securely into your vault!" })
      setTimeout(() => {
        setIsUploading(false)
        setSelectedFile(null)
        setDocumentTitle("")
        setStatusMessage(null)
        onOpenChange(false)
        if (onSuccess) onSuccess()
      }, 1000)
    } catch (err: any) {
      // Fallback for dev / unauthenticated mode: notify user
      console.warn("Upload response:", err.message)
      setStatusMessage({
        type: "error",
        text: err.message || "Unable to upload document. Please ensure you are signed in.",
      })
      setIsUploading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 gap-0 overflow-hidden bg-card border-border rounded-xl">
        <div className="p-6 pb-4 border-b border-border/80 bg-card">
          <DialogTitle className="font-serif text-2xl font-normal text-foreground">
            Deposit Life Document
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1 font-sans">
            Add a policy, deed, health record, or tax document to your vault. Review any renewal dates after processing.
          </DialogDescription>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {statusMessage && (
            <div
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon
                const isSelected = selectedCategory === cat.id
                return (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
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

          {/* Document Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground tracking-wide uppercase font-sans">
              2. Document Title
            </label>
            <Input
              value={documentTitle}
              onChange={(e) => setDocumentTitle(e.target.value)}
              placeholder="e.g. State Farm Homeowners Policy 2026"
              className="h-10 text-xs bg-background"
            />
          </div>

          {/* Drag & Drop File Zone */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground tracking-wide uppercase font-sans">
              3. Select File (PDF, DOCX, PNG, JPG up to 50MB)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileChange}
              accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg,.xlsx,.csv"
              className="hidden"
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className={cn(
                "border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition-colors bg-muted/40 hover:bg-muted/60",
                selectedFile ? "border-forest/50 bg-sage/30" : "border-border hover:border-forest/40"
              )}
            >
              {selectedFile ? (
                <div className="flex items-center justify-between p-2 rounded bg-card border border-border">
                  <div className="flex items-center gap-2.5 truncate">
                    <FileText className="size-5 text-forest shrink-0" />
                    <div className="text-left truncate">
                      <p className="text-xs font-medium text-foreground truncate">{selectedFile.name}</p>
                      <p className="text-[10px] text-muted-foreground font-mono">
                        {(selectedFile.size / 1024).toFixed(0)} KB
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="size-7 p-0"
                    onClick={(e) => {
                      e.stopPropagation()
                      setSelectedFile(null)
                    }}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center space-y-1">
                  <UploadCloud className="size-7 text-muted-foreground mb-1" />
                  <p className="text-xs font-medium text-foreground">Click to browse or drop file here</p>
                  <p className="text-[11px] text-muted-foreground">Files are stored in your private vault.</p>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="pt-2 border-t border-border/80 flex items-center justify-between sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="forest"
              size="sm"
              disabled={isUploading || !selectedFile}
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
                  <span>Deposit to Vault</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
