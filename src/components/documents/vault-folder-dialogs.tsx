'use client'

import React, { useState } from 'react'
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
import { FolderPlus, FolderEdit, Trash2, FolderSync, AlertTriangle, Loader2 } from 'lucide-react'
import { FolderOption } from './vault-upload-dialog'

// 1. Create Folder Dialog
interface CreateFolderDialogProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (newFolder: any) => void
}

const PRESET_COLORS = [
  '#47634F', // Forest
  '#B9785C', // Terracotta
  '#2563EB', // Blue
  '#7C3AED', // Purple
  '#0D9488', // Teal
  '#D97706', // Amber
  '#4B5563', // Slate
]

export function CreateFolderDialog({ isOpen, onClose, onSuccess }: CreateFolderDialogProps) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(PRESET_COLORS[0])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    setIsSubmitting(true)
    setError(null)

    try {
      const res = await fetch('/api/v1/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), color }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to create folder')
      }

      const data = await res.json()
      setName('')
      setColor(PRESET_COLORS[0])
      onSuccess(data.folder || data)
      onClose()
    } catch (err: any) {
      setError(err.message || 'Failed to create folder')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[420px] bg-warm-white border-warm-border p-6 rounded-2xl shadow-xl">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <div className="flex items-center space-x-2 text-forest mb-1">
              <FolderPlus className="h-5 w-5" />
              <DialogTitle className="font-serif text-xl text-warm-ink">Create New Folder</DialogTitle>
            </div>
            <DialogDescription className="text-xs text-warm-ink/70">
              Organize related policies, medical records, or tax returns.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-xs font-medium text-warm-ink/80 mb-1.5">
                Folder Name
              </label>
              <Input
                placeholder="e.g. Health & Dental, Auto Insurance"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                className="bg-warm-white border-warm-border text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-warm-ink/80 mb-1.5">
                Color Tag
              </label>
              <div className="flex items-center space-x-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-6 h-6 rounded-full transition-transform ${
                      color === c ? 'scale-125 ring-2 ring-offset-2 ring-forest' : 'hover:scale-110'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded border border-rose-200">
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
              className="text-warm-ink/70 hover:text-warm-ink"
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
                  Creating...
                </>
              ) : (
                'Create Folder'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// 2. Rename Folder Dialog
interface RenameFolderDialogProps {
  isOpen: boolean
  onClose: () => void
  folder: FolderOption | null
  onSuccess: (updatedFolder: any) => void
}

export function RenameFolderDialog({
  isOpen,
  onClose,
  folder,
  onSuccess,
}: RenameFolderDialogProps) {
  const [name, setName] = useState(folder?.name || '')
  const [syncedFolderId, setSyncedFolderId] = useState<string | null>(folder?.id ?? null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (folder && folder.id !== syncedFolderId) {
    setSyncedFolderId(folder.id)
    setName(folder.name)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!folder || !name.trim()) return

    setIsSubmitting(true)
    setError(null)

    try {
      const res = await fetch(`/api/v1/folders/${folder.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to rename folder')
      }

      const data = await res.json()
      onSuccess(data.folder || data)
      onClose()
    } catch (err: any) {
      setError(err.message || 'Failed to rename folder')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[420px] bg-warm-white border-warm-border p-6 rounded-2xl shadow-xl">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <div className="flex items-center space-x-2 text-forest mb-1">
              <FolderEdit className="h-5 w-5" />
              <DialogTitle className="font-serif text-xl text-warm-ink">Rename Folder</DialogTitle>
            </div>
          </DialogHeader>

          <div className="py-4">
            <label className="block text-xs font-medium text-warm-ink/80 mb-1.5">
              Folder Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              className="bg-warm-white border-warm-border text-sm"
            />
            {error && (
              <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded border border-rose-200 mt-2">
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
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// 3. Delete Folder Dialog
interface DeleteFolderDialogProps {
  isOpen: boolean
  onClose: () => void
  folder: FolderOption | null
  onSuccess: (deletedFolderId: string) => void
}

export function DeleteFolderDialog({
  isOpen,
  onClose,
  folder,
  onSuccess,
}: DeleteFolderDialogProps) {
  const [unlinkDocuments, setUnlinkDocuments] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleDelete = async () => {
    if (!folder) return

    setIsDeleting(true)
    setError(null)

    try {
      const url = `/api/v1/folders/${folder.id}?unlinkDocuments=${unlinkDocuments}`
      const res = await fetch(url, { method: 'DELETE' })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to delete folder')
      }

      onSuccess(folder.id)
      onClose()
    } catch (err: any) {
      setError(err.message || 'Failed to delete folder')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[440px] bg-warm-white border-warm-border p-6 rounded-2xl shadow-xl">
        <DialogHeader>
          <div className="flex items-center space-x-2 text-rose-600 mb-1">
            <AlertTriangle className="h-5 w-5" />
            <DialogTitle className="font-serif text-xl text-warm-ink">Delete Folder</DialogTitle>
          </div>
          <DialogDescription className="text-sm text-warm-ink/80">
            Are you sure you want to delete <span className="font-semibold text-warm-ink">&ldquo;{folder?.name}&rdquo;</span>?
          </DialogDescription>
        </DialogHeader>

        <div className="py-3 space-y-3">
          <label className="flex items-start space-x-3 cursor-pointer p-3 rounded-lg border border-warm-border bg-warm-light/40 hover:bg-warm-light">
            <input
              type="checkbox"
              checked={unlinkDocuments}
              onChange={(e) => setUnlinkDocuments(e.target.checked)}
              className="mt-0.5 rounded text-forest focus:ring-forest"
            />
            <div className="text-xs text-warm-ink">
              <span className="font-medium block">Safely move documents to Vault Root</span>
              <span className="text-warm-ink/60">
                Documents in this folder will not be deleted; they will be moved to the main vault.
              </span>
            </div>
          </label>

          {error && (
            <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-lg border border-rose-200">
              {error}
            </p>
          )}
        </div>

        <DialogFooter className="flex items-center justify-between sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={isDeleting}
            className="text-warm-ink/70"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={isDeleting}
            className="bg-rose-600 text-white hover:bg-rose-700"
          >
            {isDeleting ? 'Deleting...' : 'Delete Folder'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// 4. Move Document Dialog
interface MoveDocumentDialogProps {
  isOpen: boolean
  onClose: () => void
  document: any
  folders: FolderOption[]
  onSuccess: (updatedDoc: any) => void
}

export function MoveDocumentDialog({
  isOpen,
  onClose,
  document,
  folders,
  onSuccess,
}: MoveDocumentDialogProps) {
  const [selectedFolderId, setSelectedFolderId] = useState<string>(document?.folderId || '')
  const [syncedDocId, setSyncedDocId] = useState<string | null>(document?.id ?? null)
  const [isMoving, setIsMoving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (document && document.id !== syncedDocId) {
    setSyncedDocId(document.id)
    setSelectedFolderId(document.folderId || '')
  }

  const handleMove = async () => {
    if (!document) return

    setIsMoving(true)
    setError(null)

    try {
      const res = await fetch(`/api/v1/documents/${document.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folderId: selectedFolderId === '' ? null : selectedFolderId,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to move document')
      }

      const data = await res.json()
      onSuccess(data.document || data)
      onClose()
    } catch (err: any) {
      setError(err.message || 'Failed to move document')
    } finally {
      setIsMoving(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[420px] bg-warm-white border-warm-border p-6 rounded-2xl shadow-xl">
        <DialogHeader>
          <div className="flex items-center space-x-2 text-forest mb-1">
            <FolderSync className="h-5 w-5" />
            <DialogTitle className="font-serif text-xl text-warm-ink">Move Document</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-warm-ink/70 truncate">
            Moving: <span className="font-medium text-warm-ink">{document?.name}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <label className="block text-xs font-medium text-warm-ink/80 mb-1.5">
            Select Destination Folder
          </label>
          <select
            value={selectedFolderId}
            onChange={(e) => setSelectedFolderId(e.target.value)}
            className="w-full px-3 py-2 bg-warm-white border border-warm-border rounded-lg text-sm text-warm-ink focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest"
          >
            <option value="">Vault Root (No folder)</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          {error && (
            <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded border border-rose-200 mt-2">
              {error}
            </p>
          )}
        </div>

        <DialogFooter className="flex items-center justify-between sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={isMoving}
            className="text-warm-ink/70"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleMove}
            disabled={isMoving}
            className="bg-forest text-warm-white hover:bg-forest/90"
          >
            {isMoving ? 'Moving...' : 'Move Here'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
