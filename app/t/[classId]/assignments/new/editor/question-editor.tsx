'use client'

import { useState, useRef, useEffect } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { LaTeXRenderer } from '@/components/create-assignment/latex-renderer'
import { StatusPill } from '@/components/create-assignment/status-pill'
import { getQuestionStatus } from '@/lib/create-assignment-mock'
import {
  Upload,
  Link2,
  CheckSquare,
  Loader2,
  ImageIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type {
  AssignmentQuestion,
  QuestionType,
  McqOption,
  AnswerKey,
} from '@/lib/create-assignment-mock'

/** Prompt field: shows rendered LaTeX when not editing, raw textarea when focused (so $ signs are hidden while viewing) */
function PromptField({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  const [focused, setFocused] = useState(false)
  const [editValue, setEditValue] = useState(value)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (focused) {
      setEditValue(value)
      textareaRef.current?.focus()
    }
  }, [focused, value])

  if (focused) {
    return (
      <div className="min-h-[80px] rounded-md border border-input bg-background px-3 py-2">
        <textarea
          ref={textareaRef}
          value={editValue}
          onChange={(e) => {
            const v = e.target.value
            setEditValue(v)
            onChange(v)
          }}
          onBlur={() => {
            setFocused(false)
            onChange(editValue)
          }}
          placeholder={placeholder}
          className="min-h-[64px] w-full resize-none bg-transparent text-sm font-mono outline-none"
          rows={3}
        />
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setFocused(true)}
      className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-left text-sm hover:border-stone-300"
    >
      <div className="[&_.katex]:text-inherit">
        <LaTeXRenderer
          content={value || placeholder || ''}
          className={!value ? 'text-stone-400' : ''}
        />
      </div>
    </button>
  )
}

const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: 'MCQ', label: 'Multiple choice' },
  { value: 'SHORT_ANSWER', label: 'Short answer' },
  { value: 'NUMERIC', label: 'Numeric' },
  { value: 'MULTI_PART', label: 'Multi-part' },
  { value: 'HOTSPOT', label: 'Interactive diagram' },
]

interface QuestionEditorProps {
  question: AssignmentQuestion
  onUpdate: (updates: Partial<AssignmentQuestion>) => void
  onGenerateKey: () => void
  onVerifyKey?: () => Promise<{ isValid: boolean; wasCorrected?: boolean }>
  isMathGenerating: boolean
  missingMathCount: number
  onRunMathQueue: () => void
}

export function QuestionEditor({
  question,
  onUpdate,
  onGenerateKey,
  onVerifyKey,
  isMathGenerating,
  missingMathCount,
  onRunMathQueue,
}: QuestionEditorProps) {
  const [isVerifying, setIsVerifying] = useState(false)
  const [verifyResult, setVerifyResult] = useState<{
    isValid: boolean
    wasCorrected?: boolean
  } | null>(null)

  useEffect(() => {
    setVerifyResult(null)
  }, [question.answerKey])
  const isTeacherGraded =
    question.teacherGraded || question.type === 'TEACHER_GRADED'
  const status = getQuestionStatus(question)
  const needsKey =
    !isTeacherGraded &&
    !question.answerKey &&
    !question._generatingKey
  const isMath = question.subjectTag === 'math'
  const needsApprove =
    isMath &&
    !isTeacherGraded &&
    question.answerKey &&
    question.answerKeySource === 'ai_suggested' &&
    question.approvalStatus !== 'approved'

  const canGenerate = needsKey && !question._generatingKey
  const canBulkMath =
    isMath && missingMathCount > 0 && !isMathGenerating && canGenerate

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
      <div
        className="flex-1 min-h-0 overflow-y-auto space-y-4 p-6"
        style={{ padding: 'var(--dashboard-padding)' }}
      >
        {/* Global answer key actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className="h-7 text-xs" disabled>
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            Upload Answer Key File
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs" disabled>
            Match Keys
          </Button>
          {missingMathCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={onRunMathQueue}
              disabled={isMathGenerating}
            >
              {isMathGenerating ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Generating…
                </>
              ) : (
                `Generate Missing Keys (${missingMathCount})`
              )}
            </Button>
          )}
        </div>

        {/* Prompt */}
        <div className="space-y-2">
          <Label className="text-xs">Prompt</Label>
          <PromptField
            value={question.prompt}
            onChange={(v) => onUpdate({ prompt: v })}
            placeholder="Enter question text. Use $...$ for LaTeX math."
          />
        </div>

        {/* Image attachment */}
        <div className="space-y-2">
          <Label className="text-xs">Images</Label>
          <div className="flex flex-wrap gap-2">
            {question.images.map((url, i) => (
              <div
                key={i}
                className="relative h-16 w-16 overflow-hidden rounded border border-stone-200 bg-stone-50"
              >
                <img
                  src={url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
            <label className="flex h-16 w-16 cursor-pointer items-center justify-center rounded border border-dashed border-stone-200 bg-stone-50 text-stone-400 hover:bg-stone-100 hover:text-stone-600">
              <ImageIcon className="h-6 w-6" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f)
                    onUpdate({
                      images: [...question.images, URL.createObjectURL(f)],
                    })
                }}
              />
            </label>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={question.isImageBasedQuestion ?? false}
              onChange={(e) =>
                onUpdate({ isImageBasedQuestion: e.target.checked })
              }
            />
            <span className="text-xs text-stone-600">
              Image-based question (image is the prompt)
            </span>
          </label>
        </div>

        {/* Question type */}
        <div className="space-y-2">
          <Label className="text-xs">Question type</Label>
          <Select
            value={
              question.type === 'TEACHER_GRADED' ? 'SHORT_ANSWER' : question.type
            }
            onValueChange={(v) =>
              onUpdate({
                type: v as QuestionType,
                options:
                  v === 'MCQ'
                    ? [
                        { id: 'a', text: '', isCorrect: false },
                        { id: 'b', text: '', isCorrect: false },
                      ]
                    : undefined,
                answerKey: undefined,
              })
            }
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {QUESTION_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Teacher-graded toggle */}
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={isTeacherGraded}
            onChange={(e) => {
              const checked = e.target.checked
              onUpdate({
                teacherGraded: checked,
                type:
                  checked && question.type === 'TEACHER_GRADED'
                    ? 'SHORT_ANSWER'
                    : question.type,
                answerKey: checked
                  ? {
                      ...question.answerKey,
                      rubricText: question.answerKey?.rubricText ?? '',
                    }
                  : null,
              })
            }}
          />
          <span className="text-xs text-stone-600">Teacher-graded</span>
        </label>

        {/* MCQ options */}
        {question.type === 'MCQ' && question.options && (
          <div className="space-y-2">
            <Label className="text-xs">Options</Label>
            <div className="space-y-2">
              {question.options.map((opt) => (
                <div
                  key={opt.id}
                  className="flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2"
                >
                  <input
                    type="radio"
                    name={`correct-${question.id}`}
                    checked={opt.isCorrect}
                    onChange={() =>
                      onUpdate({
                        answerKey: { correctOptionId: opt.id },
                        options: question.options!.map((o) => ({
                          ...o,
                          isCorrect: o.id === opt.id,
                        })),
                      })
                    }
                    className="rounded-full"
                  />
                  <Input
                    value={opt.text}
                    onChange={(e) => {
                      const text = e.target.value
                      onUpdate({
                        options: question.options!.map((o) =>
                          o.id === opt.id ? { ...o, text } : o
                        ),
                      })
                    }}
                    placeholder="Option text (use $...$ for math)"
                    className="h-8 flex-1 border-0 bg-transparent font-mono text-sm"
                  />
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => {
                  const id = `opt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
                  onUpdate({
                    options: [
                      ...question.options!,
                      { id, text: '', isCorrect: false },
                    ],
                  })
                }}
              >
                Add option
              </Button>
            </div>
          </div>
        )}

        {/* Answer Key panel */}
        <div className="rounded-xl border border-stone-200 bg-[#F3F1EE] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-stone-900">Answer Key</h4>
            <StatusPill status={status} />
          </div>

          {isTeacherGraded && (
            <div className="space-y-2">
              <Label className="text-xs">Rubric</Label>
              <Textarea
                value={question.answerKey?.rubricText ?? ''}
                onChange={(e) =>
                  onUpdate({
                    answerKey: {
                      ...question.answerKey,
                      rubricText: e.target.value,
                    },
                  })
                }
                placeholder="Rubric or grading notes"
                className="min-h-[60px] text-sm font-mono"
              />
            </div>
          )}

          {question.type === 'NUMERIC' && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs">Value</Label>
                <Input
                  type="number"
                  value={question.answerKey?.numeric?.value ?? ''}
                  onChange={(e) =>
                    onUpdate({
                      answerKey: {
                        ...question.answerKey,
                        numeric: {
                          ...question.answerKey?.numeric,
                          value: parseFloat(e.target.value) || 0,
                        },
                      },
                    })
                  }
                  className="h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Tolerance</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={question.answerKey?.numeric?.tolerance ?? ''}
                  onChange={(e) =>
                    onUpdate({
                      answerKey: {
                        ...question.answerKey,
                        numeric: {
                          ...question.answerKey?.numeric,
                          value: question.answerKey?.numeric?.value ?? 0,
                          tolerance: parseFloat(e.target.value) || undefined,
                        },
                      },
                    })
                  }
                  placeholder="0.01"
                  className="h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Units</Label>
                <Input
                  value={question.answerKey?.numeric?.units ?? ''}
                  onChange={(e) =>
                    onUpdate({
                      answerKey: {
                        ...question.answerKey,
                        numeric: {
                          ...question.answerKey?.numeric,
                          value: question.answerKey?.numeric?.value ?? 0,
                          units: e.target.value || undefined,
                        },
                      },
                    })
                  }
                  placeholder="optional"
                  className="h-8"
                />
              </div>
            </div>
          )}

          {question.type === 'SHORT_ANSWER' && (
            <div className="space-y-2">
              <Label className="text-xs">Expected answer(s)</Label>
              <Input
                value={
                  Array.isArray(question.answerKey?.expectedAnswers)
                    ? question.answerKey.expectedAnswers.join('; ')
                    : ''
                }
                onChange={(e) =>
                  onUpdate({
                    answerKey: {
                      ...question.answerKey,
                      expectedAnswers: e.target.value
                        .split(';')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    },
                  })
                }
                placeholder="Answer 1; Answer 2 (use $...$ for math)"
                className="h-8 font-mono text-sm"
              />
              <Input
                value={question.answerKey?.rubricNotes ?? ''}
                onChange={(e) =>
                  onUpdate({
                    answerKey: {
                      ...question.answerKey,
                      rubricNotes: e.target.value || undefined,
                    },
                  })
                }
                placeholder="Rubric notes (optional)"
                className="h-8 text-sm font-mono"
              />
            </div>
          )}

          {!isTeacherGraded && (
            <div className="mt-3 flex flex-wrap gap-2">
              {canGenerate && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={onGenerateKey}
                  disabled={isMathGenerating && !question._generatingKey}
                >
                  {question._generatingKey ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Generating…
                    </>
                  ) : (
                    <>
                      <Link2 className="mr-1.5 h-3.5 w-3.5" />
                      Generate Key
                    </>
                  )}
                </Button>
              )}
              {question.answerKey && question.answerKeySource === 'ai_suggested' && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    disabled={isVerifying || !onVerifyKey}
                    onClick={async () => {
                      if (!onVerifyKey) return
                      setIsVerifying(true)
                      setVerifyResult(null)
                      try {
                        const res = await onVerifyKey()
                        if (res) setVerifyResult(res)
                      } finally {
                        setIsVerifying(false)
                      }
                    }}
                  >
                    {isVerifying ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Verifying…
                      </>
                    ) : (
                      'Verify'
                    )}
                  </Button>
                  {verifyResult && (
                    <div
                      className={cn(
                        'flex items-center rounded-md border px-3 py-1.5 text-xs font-medium',
                        verifyResult.isValid
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-amber-300 bg-amber-50 text-amber-800'
                      )}
                    >
                      {verifyResult.isValid
                        ? '0 errors detected'
                        : verifyResult.wasCorrected
                          ? 'Answer key corrected'
                          : 'Verification complete'}
                    </div>
                  )}
                </>
              )}
              {needsApprove && (
                <Button
                  size="sm"
                  className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700"
                  onClick={() =>
                    onUpdate({ approvalStatus: 'approved' as const })
                  }
                >
                  <CheckSquare className="mr-1.5 h-3.5 w-3.5" />
                  Approve
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right preview panel - collapsible */}
      <div className="shrink-0 border-t border-stone-200 bg-stone-50/50 p-4">
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
          Preview
        </h4>
        <div className="rounded-lg border border-stone-200 bg-white p-3 text-sm">
          <LaTeXRenderer content={question.prompt || 'No prompt'} />
          {question.images.length > 0 && (
            <div className="mt-2 flex gap-2">
              {question.images.map((url, i) => (
                <img
                  key={i}
                  src={url}
                  alt=""
                  className="max-h-24 rounded border object-contain"
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
