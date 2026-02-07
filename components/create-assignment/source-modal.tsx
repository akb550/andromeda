'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { LaTeXRenderer } from './latex-renderer'
import type { SourceArtifact } from '@/lib/create-assignment-mock'

interface SourceModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  artifact: SourceArtifact | null | undefined
  questionNumber?: number
}

export function SourceModal({
  open,
  onOpenChange,
  artifact,
  questionNumber,
}: SourceModalProps) {
  if (!artifact) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-xl bg-card">
        <DialogHeader>
          <DialogTitle>
            Source {questionNumber != null ? `— Question ${questionNumber}` : ''}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {artifact.page != null && (
            <p className="text-xs text-muted-foreground">Page {artifact.page}</p>
          )}
          {artifact.rawText && (
            <div className="rounded-lg border border-stone-200 bg-stone-50/50 p-3 text-sm">
              <LaTeXRenderer content={artifact.rawText} />
            </div>
          )}
          {artifact.cropImageUrl && (
            <div className="rounded-lg border border-stone-200 overflow-hidden">
              <img
                src={artifact.cropImageUrl}
                alt="Extracted source"
                className="max-h-64 w-full object-contain bg-white"
              />
            </div>
          )}
          {!artifact.rawText && !artifact.cropImageUrl && (
            <p className="text-sm text-muted-foreground">
              No source artifact available.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
