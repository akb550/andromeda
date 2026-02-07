'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CreateAssignmentTopBar } from '@/components/create-assignment/create-assignment-top-bar'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { FileText, Camera, ImageIcon, X, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { createMockDraft, MOCK_CLASSES } from '@/lib/create-assignment-mock'
import type { SourceFile } from '@/lib/create-assignment-mock'

interface SourceStepClientProps {
  classId: string
  className?: string
  classPeriod?: string | null
}

type SourceType = 'homework' | 'photo' | 'notes'

export function SourceStepClient({
  classId,
  className = 'Algebra I',
  classPeriod = 'Period 1',
}: SourceStepClientProps) {
  const router = useRouter()
  const [selectedSource, setSelectedSource] = useState<SourceType | null>(null)
  const [files, setFiles] = useState<SourceFile[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [isConverting, setIsConverting] = useState(false)

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const items = Array.from(e.dataTransfer.files)
      addFiles(items)
    },
    []
  )

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const items = Array.from(e.target.files || [])
      addFiles(items)
      e.target.value = ''
    },
    []
  )

  const addFiles = (items: File[]) => {
    const newFiles: SourceFile[] = items.map((f) => ({
      id: `${f.name}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      name: f.name,
      size: f.size,
      type: f.type,
      url: URL.createObjectURL(f),
    }))
    setFiles((prev) => [...prev, ...newFiles])
  }

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id))
  }

  const handleConvert = async () => {
    setIsConverting(true)
    try {
      const res = await fetch('/api/assignment-drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          title: `Homework - ${className}`,
          questions: createMockDraft(classId, className).questions,
          sourceFiles: files.map((f) => ({ id: f.id, name: f.name, size: f.size, type: f.type })),
        }),
      })
      const data = await res.json()
      if (data.draft?.id) {
        router.push(`/t/${classId}/assignments/new/editor?draftId=${data.draft.id}`)
      } else {
        router.push(`/t/${classId}/assignments/new/editor`)
      }
    } catch {
      router.push(`/t/${classId}/assignments/new/editor`)
    } finally {
      setIsConverting(false)
    }
  }

  const classes = MOCK_CLASSES
  const currentClass = classes.find((c) => c.id === classId) ?? {
    id: classId,
    name: className,
    period: classPeriod,
  }

  const dropzone = (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 transition-colors',
        isDragging
          ? 'border-stone-400 bg-stone-100'
          : 'border-stone-200 bg-stone-50/50 hover:border-stone-300 hover:bg-stone-50'
      )}
    >
      <p className="text-sm text-stone-600">Drag and drop files here</p>
      <p className="mt-1 text-xs text-stone-500">or</p>
      <label className="mt-2">
        <input
          type="file"
          multiple
          accept=".pdf,.doc,.docx,image/*"
          className="hidden"
          onChange={handleFileSelect}
        />
        <span className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50">
          Browse files
        </span>
      </label>
    </div>
  )

  return (
    <div className="flex h-full flex-col overflow-hidden bg-stone-50/30">
      <CreateAssignmentTopBar
        classId={classId}
        classes={classes}
        currentClassName={currentClass.name}
        currentClassPeriod={currentClass.period}
        lockedClass={false}
        step={1}
        onSaveDraft={() => {}}
        backHref={`/t/${classId}/assignments`}
        nextHref={undefined}
      />

      <div
        className="flex-1 overflow-y-auto px-6 py-8"
        style={{ padding: 'var(--dashboard-padding)' }}
      >
        <Link
          href={`/t/${classId}/assignments`}
          className="mb-6 inline-block text-sm text-stone-500 hover:text-stone-700"
        >
          ← Back to assignments
        </Link>

        <h2 className="mb-6 text-lg font-semibold text-stone-900">
          Choose input source
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          {/* Card A: Upload Homework */}
          <Card
            className={cn(
              'cursor-pointer transition-colors hover:border-stone-300',
              selectedSource === 'homework' && 'ring-2 ring-stone-400'
            )}
            onClick={() => setSelectedSource('homework')}
          >
            <CardContent className="flex flex-col items-center p-6">
              <div className="rounded-full bg-stone-100 p-4">
                <FileText className="h-8 w-8 text-stone-600" />
              </div>
              <h3 className="mt-3 font-semibold text-stone-900">
                Upload Homework
              </h3>
              <p className="mt-1 text-center text-xs text-stone-500">
                PDF, DOC, or images
              </p>
            </CardContent>
          </Card>

          {/* Card B: Upload Photo */}
          <Card
            className={cn(
              'cursor-pointer transition-colors hover:border-stone-300',
              selectedSource === 'photo' && 'ring-2 ring-stone-400'
            )}
            onClick={() => setSelectedSource('photo')}
          >
            <CardContent className="flex flex-col items-center p-6">
              <div className="rounded-full bg-stone-100 p-4">
                <Camera className="h-8 w-8 text-stone-600" />
              </div>
              <h3 className="mt-3 font-semibold text-stone-900">
                Upload Photo
              </h3>
              <p className="mt-1 text-center text-xs text-stone-500">
                Worksheet photo
              </p>
            </CardContent>
          </Card>

          {/* Card C: Notes → Questions */}
          <Card
            className={cn(
              'cursor-pointer transition-colors hover:border-stone-300',
              selectedSource === 'notes' && 'ring-2 ring-stone-400'
            )}
            onClick={() => setSelectedSource('notes')}
          >
            <CardContent className="flex flex-col items-center p-6">
              <div className="rounded-full bg-stone-100 p-4">
                <ImageIcon className="h-8 w-8 text-stone-600" />
              </div>
              <h3 className="mt-3 font-semibold text-stone-900">
                Notes → Questions
              </h3>
              <p className="mt-1 text-center text-xs text-stone-500">
                Notes images or doc
              </p>
            </CardContent>
          </Card>
        </div>

        {selectedSource && (
          <div className="mt-8 max-w-2xl">
            <h3 className="mb-3 text-sm font-medium text-stone-700">Upload</h3>
            {dropzone}

            {files.length > 0 && (
              <div className="mt-4 space-y-2">
                {files.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between rounded-lg border border-stone-200 bg-white px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-stone-400" />
                      <span className="truncate text-sm text-stone-700">
                        {f.name}
                      </span>
                      <span className="shrink-0 text-xs text-stone-500">
                        {(f.size / 1024).toFixed(1)} KB · {f.type}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(f.id)}
                      className="shrink-0 rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
                      aria-label="Remove file"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex items-center gap-4">
              <Button
                onClick={handleConvert}
                disabled={isConverting}
                className="bg-stone-900 hover:bg-stone-800"
              >
                {isConverting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Converting…
                  </>
                ) : (
                  'Convert'
                )}
              </Button>
              {files.length === 0 && (
                <span className="text-xs text-stone-500">
                  (Mock: Convert works without files)
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {isConverting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="rounded-xl bg-white px-8 py-6 shadow-lg">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-stone-600" />
            <p className="mt-3 text-sm font-medium text-stone-700">
              Converting your file…
            </p>
            <p className="mt-1 text-xs text-stone-500">
              This usually takes 1–2 seconds.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
