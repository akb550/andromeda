'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CreateAssignmentTopBar } from '@/components/create-assignment/create-assignment-top-bar'
import { CreateAssignmentProvider, useCreateAssignment } from '@/contexts/create-assignment-context'
import { QuestionList } from './question-list'
import { QuestionEditor } from './question-editor'
import { ProgressBanner } from '@/components/create-assignment/progress-banner'
import { SourceModal } from '@/components/create-assignment/source-modal'
import {
  createMockDraft,
  getQuestionStatus,
  MOCK_CLASSES,
  prepareQuestionsForSave,
} from '@/lib/create-assignment-mock'
import { useAssignmentDraftAutoSave } from '@/lib/hooks/use-assignment-draft-autosave'
import type { AssignmentDraft, AssignmentQuestion } from '@/lib/create-assignment-mock'
import { Button } from '@/components/ui/button'

interface EditorStepClientProps {
  classId: string
  className?: string
  classPeriod?: string | null
  draftId?: string
}

function EditorContent({
  classId,
  draftId,
  currentClassName,
  currentClassPeriod,
  onDraftCreated,
}: {
  classId: string
  draftId?: string
  currentClassName: string
  currentClassPeriod: string | null
  onDraftCreated?: (id: string) => void
}) {
  const router = useRouter()
  const { draft, updateQuestion, pushUndoHistory } = useCreateAssignment()
  const draftRef = useRef(draft)
  draftRef.current = draft

  const createDraft = useCallback(async (): Promise<string | null> => {
    const d = draftRef.current
    const questionsToSave = prepareQuestionsForSave(d.questions)
    const res = await fetch('/api/assignment-drafts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          title: d.title || 'Untitled',
          questions: questionsToSave,
          sourceFiles: d.sourceFiles,
          estimatedMinutes: d.estimatedMinutes,
          allowCalculator: d.allowCalculator,
          allowNotes: d.allowNotes,
        }),
    })
    const data = await res.json()
    if (!res.ok || !data.draft?.id) return null
    onDraftCreated?.(data.draft.id)
    return data.draft.id
  }, [classId, onDraftCreated])

  useAssignmentDraftAutoSave(
    draftId,
    draft,
    50,
    onDraftCreated ? (d) => createDraft() : undefined
  )
  const prevSelectedIdRef = useRef<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(
    draft.questions[0]?.id ?? null
  )
  const [sourceModal, setSourceModal] = useState<{
    open: boolean
    artifact: AssignmentQuestion['sourceArtifact'] | null | undefined
    questionNumber?: number
  }>({ open: false, artifact: null })
  const [queueRunning, setQueueRunning] = useState(false)
  const [queueProgress, setQueueProgress] = useState({ current: 0, total: 0 })
  const queueRef = useRef<{ paused: boolean; stopped: boolean }>({
    paused: false,
    stopped: false,
  })

  const selectedQuestion = draft.questions.find((q) => q.id === selectedId)

  const missingMathIds = draft.questions.filter(
    (q) =>
      q.subjectTag === 'math' &&
      !(q.teacherGraded || q.type === 'TEACHER_GRADED') &&
      !q.answerKey &&
      !q._generatingKey
  )
  const missingNonMathIds = draft.questions.filter(
    (q) =>
      q.subjectTag === 'non-math' &&
      !(q.teacherGraded || q.type === 'TEACHER_GRADED') &&
      !q.answerKey &&
      !q._generatingKey
  )
  const missingCount = missingMathIds.length + missingNonMathIds.length
  const isMathGenerating = draft.questions.some(
    (q) => q.subjectTag === 'math' && q._generatingKey
  )

  useEffect(() => {
    if (prevSelectedIdRef.current !== null && prevSelectedIdRef.current !== selectedId) {
      pushUndoHistory()
    }
    prevSelectedIdRef.current = selectedId
  }, [selectedId, pushUndoHistory])

  const generateKey = useCallback(
    async (questionId: string) => {
      const q = draft.questions.find((x) => x.id === questionId)
      if (!q || q.teacherGraded || q.type === 'TEACHER_GRADED' || q.answerKey)
        return

      updateQuestion(questionId, { _generatingKey: true })
      try {
        const res = await fetch('/api/ai/generate-answer-key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: q }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Failed to generate')
        pushUndoHistory()
        updateQuestion(questionId, {
          _generatingKey: false,
          answerKey: data.answerKey,
          answerKeySource: 'ai_suggested',
          approvalStatus: q.subjectTag === 'math' ? 'unapproved' : undefined,
          verificationStatus: 'verified',
          confidence: 'high',
        })
      } catch (err) {
        console.error(err)
        updateQuestion(questionId, { _generatingKey: false })
        pushUndoHistory()
        updateQuestion(questionId, {
          answerKey: q.type === 'MCQ'
            ? { correctOptionId: q.options?.[0]?.id }
            : q.type === 'NUMERIC'
              ? { numeric: { value: 0, tolerance: 0.01 } }
              : { expectedAnswers: ['Error – check manually'] },
          answerKeySource: 'ai_suggested',
          approvalStatus: 'unapproved',
          verificationStatus: 'needs_review',
          confidence: 'low',
        })
      }
    },
    [draft.questions, updateQuestion, pushUndoHistory]
  )

  const verifyKey = useCallback(
    async (questionId: string): Promise<{ isValid: boolean; wasCorrected?: boolean }> => {
      const q = draft.questions.find((x) => x.id === questionId)
      if (!q?.answerKey || q.answerKeySource !== 'ai_suggested') {
        return { isValid: true }
      }

      const res = await fetch('/api/ai/verify-answer-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: q.prompt,
          answerKey: q.answerKey,
          type: q.type,
          options: q.options,
        }),
      })
      const result = await res.json()
      if (!res.ok) return { isValid: true }

      if (!result.isValid && result.correctedAnswerKey) {
        pushUndoHistory()
        updateQuestion(questionId, {
          answerKey: result.correctedAnswerKey,
          verificationStatus: 'verified',
          approvalStatus: q.subjectTag === 'math' ? 'approved' as const : undefined,
        })
        return { isValid: false, wasCorrected: true }
      }
      return { isValid: true }
    },
    [draft.questions, updateQuestion, pushUndoHistory]
  )

  const runMathQueue = useCallback(() => {
    const ids = missingMathIds.map((q) => q.id)
    if (ids.length === 0) return

    setQueueRunning(true)
    setQueueProgress({ current: 0, total: ids.length })
    queueRef.current = { paused: false, stopped: false }

    const runNext = (index: number) => {
      if (queueRef.current.stopped || index >= ids.length) {
        setQueueRunning(false)
        return
      }
      if (queueRef.current.paused) {
        setTimeout(() => runNext(index), 300)
        return
      }
      const id = ids[index]
      setQueueProgress({ current: index + 1, total: ids.length })
      generateKey(id).then(() => runNext(index + 1))
    }
    runNext(0)
  }, [missingMathIds, generateKey])

  const openSource = (q: AssignmentQuestion) => {
    setSourceModal({
      open: true,
      artifact: q.sourceArtifact ?? null,
      questionNumber: q.order,
    })
  }

  const classes = MOCK_CLASSES
  const currentClass = classes.find((c) => c.id === classId) ?? {
    id: classId,
    name: currentClassName,
    period: currentClassPeriod,
  }

  const [isSaving, setIsSaving] = useState(false)

  const saveDraft = useCallback(async () => {
    if (!draftId) return false
    setIsSaving(true)
    try {
      const latest = draftRef.current
      const questionsToSave = prepareQuestionsForSave(latest.questions)
      const res = await fetch(`/api/assignment-drafts/${draftId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: latest.title,
          dueAt: latest.dueAt,
          estimatedMinutes: latest.estimatedMinutes,
          questions: questionsToSave,
          sourceFiles: latest.sourceFiles,
          allowCalculator: latest.allowCalculator,
          allowNotes: latest.allowNotes,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        console.error('Save failed:', err)
        return false
      }
      return true
    } catch (e) {
      console.error('Save failed:', e)
      return false
    } finally {
      setIsSaving(false)
    }
  }, [draftId])

  const handleSaveDraft = useCallback(async () => {
    if (draftId) {
      await saveDraft()
    } else if (onDraftCreated) {
      setIsSaving(true)
      try {
        const id = await createDraft()
        if (id) onDraftCreated(id)
      } finally {
        setIsSaving(false)
      }
    }
  }, [draftId, saveDraft, createDraft, onDraftCreated])

  const handleNext = useCallback(async () => {
    setIsSaving(true)
    try {
      let id: string | null = null
      if (draftId) {
        const ok = await saveDraft()
        if (ok) {
          id = draftId
        }
      }
      if (!id && onDraftCreated) {
        id = await createDraft()
      }
      if (id) {
        await new Promise((r) => setTimeout(r, 200))
        window.location.href = `/t/${classId}/assignments/new/assign?draftId=${id}`
      } else {
        router.push(`/t/${classId}/assignments/new/assign`)
      }
    } finally {
      setIsSaving(false)
    }
  }, [draftId, saveDraft, createDraft, onDraftCreated, classId, router])

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-stone-50/30">
      <CreateAssignmentTopBar
        classId={classId}
        classes={classes}
        currentClassName={currentClass.name}
        currentClassPeriod={currentClass.period}
        lockedClass={true}
        step={2}
        onSaveDraft={handleSaveDraft}
        saveDisabled={isSaving}
        backHref={`/t/${classId}/assignments/new`}
        onNext={handleNext}
        nextLabel={isSaving ? 'Saving…' : 'Next'}
        nextDisabled={isSaving}
      />

      {queueRunning && (
        <div className="shrink-0 px-6 py-2">
          <ProgressBanner
            current={queueProgress.current}
            total={queueProgress.total}
            onPause={() => {
              queueRef.current.paused = true
            }}
            onStop={() => {
              queueRef.current.stopped = true
            }}
          />
        </div>
      )}

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left: Question List */}
        <div className="flex w-72 shrink-0 flex-col border-r border-stone-200 bg-[#F3F1EE]">
          <QuestionList
            questions={draft.questions}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onOpenSource={openSource}
            isMathGenerating={isMathGenerating}
          />
        </div>

        {/* Center: Question Editor */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {selectedQuestion ? (
            <QuestionEditor
              question={selectedQuestion}
              onUpdate={(updates) => updateQuestion(selectedQuestion.id, updates)}
              onGenerateKey={() => generateKey(selectedQuestion.id)}
              onVerifyKey={() => verifyKey(selectedQuestion.id)}
              isMathGenerating={isMathGenerating}
              missingMathCount={missingMathIds.length}
              onRunMathQueue={runMathQueue}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center p-8">
              <p className="text-sm text-stone-500">
                {draft.questions.length === 0
                  ? 'No questions. Add one above.'
                  : 'Select a question to edit.'}
              </p>
            </div>
          )}
        </div>
      </div>

      <SourceModal
        open={sourceModal.open}
        onOpenChange={(open) =>
          setSourceModal((s) => ({ ...s, open }))
        }
        artifact={sourceModal.artifact}
        questionNumber={sourceModal.questionNumber}
      />
    </div>
  )
}

export function EditorStepClient({
  classId,
  className = 'Algebra I',
  classPeriod = 'Period 1',
  draftId: draftIdProp,
}: EditorStepClientProps) {
  const router = useRouter()
  const [draftId, setDraftId] = useState(draftIdProp ?? null)
  const [initialDraft, setInitialDraft] = useState<AssignmentDraft | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (draftIdProp) {
      setDraftId(draftIdProp)
      fetch(`/api/assignment-drafts/${draftIdProp}?_=${Date.now()}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((data) => {
          if (data.draft) {
            const d = data.draft
            setInitialDraft({
              id: d.id,
              classId: d.classId,
              title: d.title,
              dueAt: d.dueAt,
              estimatedMinutes: d.estimatedMinutes ?? 30,
              sourceFiles: d.sourceFiles ?? [],
              questions: d.questions ?? [],
              gradingMode: 'Mixed',
              allowCalculator: d.allowCalculator ?? true,
              allowNotes: d.allowNotes ?? true,
            })
          } else {
            setInitialDraft(createMockDraft(classId, className))
          }
        })
        .catch(() => setInitialDraft(createMockDraft(classId, className)))
        .finally(() => setLoading(false))
    } else {
      const mock = createMockDraft(classId, className)
      const createDraft = (attempt = 0): Promise<void> => {
        const maxAttempts = 3
        return fetch('/api/assignment-drafts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            classId,
            title: mock.title,
            questions: mock.questions,
            sourceFiles: mock.sourceFiles,
          }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data.draft?.id) {
              setDraftId(data.draft.id)
              setInitialDraft({
                id: data.draft.id,
                classId: data.draft.classId,
                title: data.draft.title,
                dueAt: data.draft.dueAt,
                estimatedMinutes: data.draft.estimatedMinutes ?? 30,
                sourceFiles: data.draft.sourceFiles ?? [],
                questions: data.draft.questions ?? [],
                gradingMode: 'Mixed',
                allowCalculator: data.draft.allowCalculator ?? true,
                allowNotes: data.draft.allowNotes ?? true,
              })
              router.replace(`/t/${classId}/assignments/new/editor?draftId=${data.draft.id}`)
            } else if (attempt < maxAttempts - 1) {
              return createDraft(attempt + 1)
            } else {
              setInitialDraft(mock)
            }
          })
          .catch(() => {
            if (attempt < maxAttempts - 1) {
              return createDraft(attempt + 1)
            }
            setInitialDraft(mock)
          })
      }
      createDraft().finally(() => setLoading(false))
    }
  }, [classId, className, draftIdProp, router])

  useEffect(() => {
    if (draftIdProp || draftId || loading || !initialDraft) return
    const id = setInterval(() => {
      const mock = createMockDraft(classId, className)
      fetch('/api/assignment-drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          title: initialDraft.title || mock.title,
          questions: initialDraft.questions,
          sourceFiles: initialDraft.sourceFiles,
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.draft?.id) {
            setDraftId(data.draft.id)
            router.replace(`/t/${classId}/assignments/new/editor?draftId=${data.draft.id}`)
          }
        })
        .catch(() => {})
    }, 5000)
    return () => clearInterval(id)
  }, [draftIdProp, draftId, loading, initialDraft, classId, className, router])

  const onDraftCreated = useCallback(
    (id: string) => {
      setDraftId(id)
      router.replace(`/t/${classId}/assignments/new/editor?draftId=${id}`)
    },
    [classId, router]
  )

  if (loading || !initialDraft) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-sm text-stone-500">Loading…</p>
      </div>
    )
  }

  return (
    <CreateAssignmentProvider initialDraft={initialDraft}>
      <EditorContent
        classId={classId}
        draftId={draftId ?? undefined}
        currentClassName={className}
        currentClassPeriod={classPeriod}
        onDraftCreated={onDraftCreated}
      />
    </CreateAssignmentProvider>
  )
}
