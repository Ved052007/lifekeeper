'use client'

import React, { useState, useEffect } from 'react'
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
import { Edit3, Tag as TagIcon, X, Loader2 } from 'lucide-react'

interface VaultEditModalProps {
  isOpen: boolean
  onClose: () => void
  document: any
  onSuccess: (updatedDoc: any) => void
}

const CATEGORIES = [
  { value: 'INSURANCE', label: 'Insurance' },
  { value: 'HEALTH_MEDICAL', label: 'Health & Medical' },
  { value: 'LEGAL_ESTATE', label: 'Legal & Estate' },
  { value: 'TAXES_FINANCE', label: 'Taxes & Finance' },
  { value: 'FAMILY_IDENTITY', label: 'Family & Identity' },
  { value: 'PROPERTY_VEHICLE', label: 'Property & Vehicle' },
  { value: 'RECEIPTS_WARRANTIES', label: 'Receipts & Warranties' },
  { value: 'EMPLOYMENT_CAREER', label: 'Employment & Career' },
  { value: 'OTHER', label: 'General / Other' },
]

export function VaultEditModal({
  isOpen,
  onClose,
  document,
  onSuccess,
}: VaultEditModalProps) {
  const [name, setName] = useState(document?.name || '')
  const [category, setCategory] = useState(document?.documentType || 'OTHER')
  const [description, setDescription] = useState(document?.description || '')
  const [tags, setTags] = useState<string[]>(
    Array.isArray(document?.tags) ? [...document.tags] : []
  )
  const [syncedDocKey, setSyncedDocKey] = useState<string | null>(document?.id ?? null)
  const [tagInput, setTagInput] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const currentDocKey = document ? `${document.id}:${document.updatedAt ?? ''}` : null
  if (currentDocKey && currentDocKey !== syncedDocKey) {
    setSyncedDocKey(currentDocKey)
    setName(document.name || '')
    setCategory(document.documentType || 'OTHER')
    setDescription(document.description || '')
    setTags(Array.isArray(document.tags) ? [...document.tags] : [])
  }

  const handleAddTag = () => {
    const trimmed = tagInput.trim().replace(/^#/, '')
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed])
      setTagInput('')
    }
  }

  const handleRemoveTag = (t: string) => {
    setTags(tags.filter((item) => item !== t))
  }

  const handleKeyDownTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      handleAddTag()
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!document || !name.trim()) return

    setIsSubmitting(true)
    setError(null)

    try {
      const res = await fetch(`/api/v1/documents/${document.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          documentType: category,
          description: description.trim() || null,
          tags,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to update document metadata')
      }

      const data = await res.json()
      onSuccess(data.document || data)
      onClose()
    } catch (err: any) {
      setError(err.message || 'Failed to update document')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[480px] bg-warm-white border-warm-border p-6 rounded-2xl shadow-xl">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <div className="flex items-center space-x-2 text-forest mb-1">
              <Edit3 className="h-5 w-5" />
              <DialogTitle className="font-serif text-xl text-warm-ink">Edit Details</DialogTitle>
            </div>
            <DialogDescription className="text-xs text-warm-ink/70">
              Update filename, domain category, tags, and notes.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-xs font-medium text-warm-ink/80 mb-1.5">
                Document Name
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="bg-warm-white border-warm-border text-sm"
              />
            </div>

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

            <div>
              <label className="block text-xs font-medium text-warm-ink/80 mb-1.5 flex items-center space-x-1.5">
                <TagIcon className="h-3.5 w-3.5 text-terracotta" />
                <span>Tags</span>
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

            <div>
              <label className="block text-xs font-medium text-warm-ink/80 mb-1.5">
                Notes & Summary
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional notes about this document..."
                className="w-full px-3 py-2 bg-warm-white border border-warm-border rounded-lg text-sm text-warm-ink focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest resize-none"
              />
            </div>

            {error && (
              <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded border border-rose-200">
                {error}
              </p>
            )}
          </div>

          <DialogFooter className="flex items-center justify-between sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-warm-ink/70"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || isSubmitting}
              className="bg-forest text-warm-white hover:bg-forest/90"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
