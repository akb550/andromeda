'use client'

import { useState } from 'react'
import { useCreateAssignment } from '@/contexts/create-assignment-context'
import { StatusPill } from '@/components/create-assignment/status-pill'
import { getQuestionStatus } from '@/lib/create-assignment-mock'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ImageIcon, Type, Undo2, Trash2, ChevronUp, ChevronDown, Link2, GripVertical } from 'lucide-react'
import { LaTeXRenderer } from '@/components/create-assignment/latex-renderer'
import { cn } from '@/lib/utils'
import type { AssignmentQuestion } from '@/lib/create-assignment-mock'

interface QuestionListProps {
  questions: AssignmentQuestion[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onOpenSource: (q: AssignmentQuestion) => void
  isMathGenerating: boolean
}

export function QuestionList({
  questions,
  selectedId,
  onSelect,
  onOpenSource,
  isMathGenerating,
}: QuestionListProps) {
  const {
    addQuestion,
    deleteQuestion,
    moveQuestion,
    reorderQuestions,
    undo,
    canUndo,
  } = useCreateAssignment()

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)

  const hasSelection = selectedId != null
  const sorted = [...questions].sort((a, b) => a.order - b.order)

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('text/plain', id)
    e.dataTransfer.effectAllowed = 'move'
    setDraggedId(id)
  }

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverId(id)
  }

  const handleDragLeave = () => {
    setDragOverId(null)
  }

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    setDraggedId(null)
    setDragOverId(null)
    const sourceId = e.dataTransfer.getData('text/plain')
    if (!sourceId || sourceId === targetId) return
    const ids = sorted.map((q) => q.id)
    const fromIdx = ids.indexOf(sourceId)
    const toIdx = ids.indexOf(targetId)
    if (fromIdx < 0 || toIdx < 0) return
    const newIds = [...ids]
    newIds.splice(fromIdx, 1)
    newIds.splice(toIdx, 0, sourceId)
    reorderQuestions(newIds)
  }

  const handleDragEnd = () => {
    setDraggedId(null)
    setDragOverId(null)
  }

  const handleDeleteClick = () => {
    if (selectedId) setDeleteConfirmId(selectedId)
  }

  const handleConfirmDelete = () => {
    if (deleteConfirmId) {
      const nextId = sorted.find((q) => q.id !== deleteConfirmId)?.id ?? null
      deleteQuestion(deleteConfirmId)
      setDeleteConfirmId(null)
      onSelect(nextId)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className="shrink-0 space-y-2 p-3"
        style={{ padding: 'var(--dashboard-padding)' }}
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={addQuestion}
            className="h-7 flex-1 text-xs"
          >
            Add Question
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!canUndo}
            className="h-7 text-xs"
            onClick={undo}
            aria-label="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!hasSelection || isMathGenerating}
            className="h-7 text-xs text-destructive hover:text-destructive"
            onClick={handleDeleteClick}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Dialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete question?</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this question? You can undo to restore it.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="flex-1 overflow-y-auto p-2">
        {sorted.length === 0 ? (
          <div className="rounded-lg border border-dashed border-stone-200 bg-white p-4 text-center">
            <p className="text-xs text-stone-500">No questions yet.</p>
            <p className="mt-1 text-xs text-stone-400">
              Add one or convert a file.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {sorted.map((q) => {
              const status = getQuestionStatus(q)
              const isSelected = q.id === selectedId

              return (
                <div
                  key={q.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, q.id)}
                  onDragOver={(e) => handleDragOver(e, q.id)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, q.id)}
                  onDragEnd={handleDragEnd}
                  className={cn(
                    'group cursor-grab rounded-lg border bg-white transition-colors active:cursor-grabbing',
                    isSelected
                      ? 'border-stone-400 shadow-sm'
                      : 'border-stone-200 hover:border-stone-300',
                    draggedId === q.id && 'opacity-50',
                    dragOverId === q.id && 'ring-1 ring-stone-400'
                  )}
                >
                  <button
                    type="button"
                    className="w-full px-3 py-2.5 text-left"
                    onClick={() => onSelect(q.id)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-semibold text-stone-500">
                            Q{q.order}
                          </span>
                          <span className="line-clamp-2 text-sm font-medium text-stone-900 [&_.katex]:text-xs">
                            <LaTeXRenderer
                              content={
                                q.prompt
                                  ? q.prompt.split('\n')[0].slice(0, 50) +
                                    (q.prompt.split('\n')[0].length > 50 ? '…' : '')
                                  : 'Untitled'
                              }
                              className="inline"
                            />
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <StatusPill status={status} />
                          {q.images.length > 0 && (
                            <ImageIcon className="h-3 w-3 text-stone-400" aria-label="Has image" />
                          )}
                          {q.prompt.includes('$') && (
                            <Type className="h-3 w-3 text-stone-400" aria-label="Has LaTeX" />
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 group-hover:opacity-100">
                        <button
                          type="button"
                          className="rounded p-0.5 hover:bg-stone-100"
                          onClick={(e) => {
                            e.stopPropagation()
                            moveQuestion(q.id, 'up')
                          }}
                          disabled={q.order <= 1}
                          aria-label="Move up"
                        >
                          <ChevronUp className="h-3.5 w-3.5 text-stone-500" />
                        </button>
                        <button
                          type="button"
                          className="rounded p-0.5 hover:bg-stone-100"
                          onClick={(e) => {
                            e.stopPropagation()
                            moveQuestion(q.id, 'down')
                          }}
                          disabled={q.order >= questions.length}
                          aria-label="Move down"
                        >
                          <ChevronDown className="h-3.5 w-3.5 text-stone-500" />
                        </button>
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center border-t border-stone-100 px-2 py-1">
                    <button
                      type="button"
                      className="flex items-center gap-1 text-[10px] text-stone-500 hover:text-stone-700"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenSource(q)
                      }}
                    >
                      <Link2 className="h-3 w-3" />
                      Source
                    </button>
                    {q._generatingKey && (
                      <span className="ml-2 inline-flex items-center gap-1 text-[10px] text-blue-600">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-500" />
                        Generating…
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
