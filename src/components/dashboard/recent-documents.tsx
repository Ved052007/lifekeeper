"use client"

import * as React from "react"
import Link from "next/link"
import {
  FileText,
  ShieldCheck,
  HeartPulse,
  Scale,
  Landmark,
  Users,
  Car,
  Receipt,
  Briefcase,
  UploadCloud,
  ChevronRight,
  Sparkles,
  ArrowRight,
} from "lucide-react"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

export interface RecentDocumentItem {
  id: string
  name: string
  size: number
  mimeType: string
  category: string
  createdAt: string
  status: string
}

export interface RecentDocumentsProps {
  documents?: RecentDocumentItem[]
  loading?: boolean
  onUploadClick?: () => void
}

export function RecentDocuments({
  documents = [],
  loading = false,
  onUploadClick,
}: RecentDocumentsProps) {
  const getCategoryBadgeVariant = (cat: string) => {
    switch (cat) {
      case "INSURANCE":
        return "forest" as const
      case "TAXES_FINANCE":
        return "sage" as const
      case "RECEIPTS_WARRANTIES":
        return "terracotta" as const
      default:
        return "neutral" as const
    }
  }

  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes === 0) return "0 KB"
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    return `${Math.round(bytes / 1024)} KB`
  }

  const formatCategoryLabel = (cat: string) => {
    switch (cat) {
      case "INSURANCE":
        return "Insurance"
      case "HEALTH_MEDICAL":
        return "Medical"
      case "LEGAL_ESTATE":
        return "Legal & Estate"
      case "TAXES_FINANCE":
        return "Taxes & Finance"
      case "FAMILY_IDENTITY":
        return "Family & Vital"
      case "PROPERTY_VEHICLE":
        return "Property"
      case "RECEIPTS_WARRANTIES":
        return "Warranty"
      case "EMPLOYMENT_CAREER":
        return "Employment"
      case "MISCELLANEOUS":
        return "Miscellaneous"
      case "OTHER":
        return "Other"
      default:
        return "Document"
    }
  }

  return (
    <Card className="border-border bg-card shadow-none rounded-lg flex flex-col h-full">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 border-b border-border p-4">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-2.5">
            <CardTitle className="font-serif text-xl sm:text-2xl font-normal text-foreground">
              Recent Vault Documents
            </CardTitle>
            {documents.length > 0 && (
              <span className="text-xs text-muted-foreground font-sans tabular-nums">
                {documents.length} {documents.length === 1 ? "record" : "records"}
              </span>
            )}
          </div>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            Files added to your vault.
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          {documents.length > 0 && (
            <Button asChild variant="ghost" size="sm" className="text-xs h-8 text-forest hover:text-forest/80 cursor-pointer">
              <Link href="/documents">
                View all
              </Link>
            </Button>
          )}
          <Button
            variant="forest"
            size="sm"
            onClick={onUploadClick}
            className="text-xs h-8 gap-1.5 shadow-subtle cursor-pointer"
          >
            <UploadCloud className="size-3.5" />
            <span>Upload</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0 flex-1 flex flex-col justify-center">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-border/60">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-8 rounded-md bg-border/60" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-48 bg-border/60" />
                    <Skeleton className="h-2.5 w-24 bg-border/60" />
                  </div>
                </div>
                <Skeleton className="h-5 w-20 rounded-full bg-border/60" />
              </div>
            ))}
          </div>
        ) : documents.length === 0 ? (
          <div className="p-6 py-8">
            <EmptyState
              icon={FileText}
              title="Your Vault Is Empty"
              description="Add your first policy, passport, estate document, or warranty to the private vault."
              action={{
                label: "Deposit First Document",
                onClick: onUploadClick || (() => {}),
              }}
              variant="muted"
              className="p-6"
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/80 hover:bg-transparent">
                  <TableHead className="text-[11px] font-semibold text-muted-foreground uppercase pl-5">Document</TableHead>
                  <TableHead className="text-[11px] font-semibold text-muted-foreground uppercase hidden sm:table-cell">Domain</TableHead>
                  <TableHead className="text-[11px] font-semibold text-muted-foreground uppercase hidden md:table-cell">Uploaded</TableHead>
                  <TableHead className="text-[11px] font-semibold text-muted-foreground uppercase hidden 2xl:table-cell">Size</TableHead>
                  <TableHead className="text-[11px] font-semibold text-muted-foreground uppercase text-right pr-5">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((doc) => {
                  const formattedDate = new Date(doc.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })

                  return (
                    <TableRow key={doc.id} className="border-border/60 hover:bg-sage/20 transition-colors group cursor-pointer">
                      <TableCell className="pl-5 font-medium py-3">
                        <Link href={`/documents/${doc.id}`} className="flex items-center gap-2.5 group-hover:text-forest transition-colors">
                          <div className="size-7 rounded bg-sage/50 border border-border/60 flex items-center justify-center text-forest shrink-0">
                            <FileText className="size-3.5" />
                          </div>
                          <span className="text-sm font-medium text-foreground break-words group-hover:text-primary">
                            {doc.name}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="hidden py-3 sm:table-cell">
                        <Badge variant={getCategoryBadgeVariant(doc.category)} size="sm" className="text-[10px]">
                          {formatCategoryLabel(doc.category)}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden py-3 text-xs tabular-nums text-muted-foreground md:table-cell">
                        {formattedDate}
                      </TableCell>
                      <TableCell className="hidden py-3 font-mono text-xs tabular-nums text-muted-foreground 2xl:table-cell">
                        {formatFileSize(doc.size)}
                      </TableCell>
                      <TableCell className="text-right pr-5 py-3">
                        <Badge variant="active" size="sm" className="text-[10px]">
                          {doc.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
