'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CreateAssignmentTopBar } from '@/components/create-assignment/create-assignment-top-bar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AssignmentSettings } from './assignment-settings'
import {
  createMockDraft,
  type AssignmentDraft,
  prepareQuestionsForSave,
} from '@/lib/create-assignment-mock'

interface TeacherClass {
  id: string
  name: string
  period: string | null
}

interface AssignStepClientProps {
  classId: string
  className?: string
  classPeriod?: string | null
  teacherClasses?: TeacherClass[]
  draftId?: string
}

export function AssignStepClient({
  classId,
  className = 'Algebra I',
  classPeriod = 'Period 1',
  teacherClasses: teacherClassesProp = [],
  draftId,
}: AssignStepClientProps) {
  const router = useRouter()
  const [draft, setDraft] = useState<AssignmentDraft | null>(null)
  const [loading, setLoading] = useState(true)
  const [assignedClassIds, setAssignedClassIds] = useState<string[]>(() =>
    [classId]
  )
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    if (draftId) {
      fetch(`/api/assignment-drafts/${draftId}?_=${Date.now()}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((data) => {
          if (data.draft) {
            const d = data.draft
            setDraft({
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
            setAssignedClassIds(Array.isArray(d.assignedClassIds) ? d.assignedClassIds : [classId])
          } else {
            setDraft(createMockDraft(classId, className))
          }
        })
        .catch(() => setDraft(createMockDraft(classId, className)))
        .finally(() => setLoading(false))
    } else {
      setDraft(createMockDraft(classId, className))
      setLoading(false)
    }
  }, [draftId, classId, className])

  useEffect(() => {
    if (!draftId || !draft) return
    const t = setTimeout(() => {
      const questionsToSave = prepareQuestionsForSave(draft.questions)
      fetch(`/api/assignment-drafts/${draftId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draft.title,
          dueAt: draft.dueAt,
          estimatedMinutes: draft.estimatedMinutes,
          questions: questionsToSave,
          sourceFiles: draft.sourceFiles,
          allowCalculator: draft.allowCalculator,
          allowNotes: draft.allowNotes,
          assignedClassIds,
        }),
      }).catch(console.error)
    }, 300)
    return () => clearTimeout(t)
  }, [draftId, draft?.title, draft?.dueAt, draft?.estimatedMinutes, draft?.questions, draft?.sourceFiles, draft?.allowCalculator, draft?.allowNotes, assignedClassIds])

  const teacherClasses = teacherClassesProp.length > 0
    ? teacherClassesProp
    : [
        { id: classId, name: className, period: classPeriod },
      ]

  const updateDraft = (updates: Partial<AssignmentDraft>) => {
    setDraft((prev) => (prev ? { ...prev, ...updates } : null))
  }

  const toggleClassAssignment = (classIdToToggle: string) => {
    setAssignedClassIds((prev) =>
      prev.includes(classIdToToggle)
        ? prev.filter((id) => id !== classIdToToggle)
        : [...prev, classIdToToggle]
    )
  }

  const saveAndConvert = useCallback(
    async (status: 'DRAFT' | 'PUBLISHED') => {
      if (!draftId || !draft) return
      setIsSaving(true)
      setSaveError(null)
      try {
        const questionsToSave = prepareQuestionsForSave(draft.questions)
        await fetch(`/api/assignment-drafts/${draftId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: draft.title,
            dueAt: draft.dueAt,
            estimatedMinutes: draft.estimatedMinutes,
            questions: questionsToSave,
            sourceFiles: draft.sourceFiles,
            allowCalculator: draft.allowCalculator,
            allowNotes: draft.allowNotes,
            assignedClassIds,
          }),
        })
        const res = await fetch(`/api/assignment-drafts/${draftId}/convert`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        })
        const data = await res.json()
        if (!res.ok) {
          setSaveError(data.error || 'Failed to save')
          return
        }
        router.push(`/t/${classId}/assignments`)
      } catch (e) {
        console.error('Save failed:', e)
        setSaveError('Failed to save')
      } finally {
        setIsSaving(false)
      }
    },
    [draftId, draft, assignedClassIds, classId, router]
  )

  if (loading || !draft) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-sm text-stone-500">Loading…</p>
      </div>
    )
  }

  const isTeacherGraded = (q: (typeof draft.questions)[0]) =>
    q.teacherGraded || q.type === 'TEACHER_GRADED'
  const autoGradedCount = draft.questions.filter(
    (q) =>
      !isTeacherGraded(q) &&
      q.answerKey &&
      (q.subjectTag !== 'math' || q.approvalStatus === 'approved')
  ).length
  const teacherGradedCount = draft.questions.filter(
    (q) =>
      isTeacherGraded(q) ||
      !q.answerKey ||
      (q.subjectTag === 'math' &&
        q.answerKey &&
        q.approvalStatus !== 'approved')
  ).length
  const gradingModeLabel =
    autoGradedCount === 0
      ? 'Teacher'
      : teacherGradedCount === 0
        ? 'Auto'
        : 'Mixed'

  const unapprovedMath = draft.questions.filter(
    (q) =>
      q.subjectTag === 'math' &&
      !isTeacherGraded(q) &&
      q.answerKey &&
      q.answerKeySource === 'ai_suggested' &&
      q.approvalStatus !== 'approved'
  )
  const hasBlockingIssue = unapprovedMath.length > 0

  const currentClass = teacherClasses.find((c) => c.id === classId) ?? {
    id: classId,
    name: className,
    period: classPeriod,
  }

  const handlePublish = () => saveAndConvert('PUBLISHED')
  const handleSaveAsDraft = () => saveAndConvert('DRAFT')

  return (
    <div className="flex h-full flex-col overflow-hidden bg-stone-50/30">
      <CreateAssignmentTopBar
        classId={classId}
        classes={teacherClasses}
        currentClassName={currentClass.name}
        currentClassPeriod={currentClass.period}
        lockedClass={true}
        step={3}
        onSaveDraft={draftId ? handleSaveAsDraft : undefined}
        saveDisabled={isSaving}
        backHref={draftId ? `/t/${classId}/assignments/new/editor?draftId=${draftId}` : `/t/${classId}/assignments/new/editor`}
        nextHref={undefined}
        nextLabel=""
      />

      <div
        className="flex-1 overflow-y-auto px-6 py-8"
        style={{ padding: 'var(--dashboard-padding)' }}
      >
        <h2 className="mb-6 text-lg font-semibold text-stone-900">
          Assign & Publish
        </h2>

        {/* Blocker banner */}
        {hasBlockingIssue && (
          <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-medium text-amber-900">
              Math answer keys must be approved before publishing.
            </p>
            <Link href={draftId ? `/t/${classId}/assignments/new/editor?draftId=${draftId}` : `/t/${classId}/assignments/new/editor`}>
              <Button
                variant="outline"
                size="sm"
                className="mt-2 border-amber-300 text-amber-800 hover:bg-amber-100"
              >
                Review unapproved ({unapprovedMath.length})
              </Button>
            </Link>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <AssignmentSettings draft={draft} onUpdate={updateDraft} />

          <Card className="rounded-xl border-stone-200 bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Grading</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                <span className="text-stone-500">Auto-graded:</span>{' '}
                {autoGradedCount}
              </p>
              <p>
                <span className="text-stone-500">Teacher-graded:</span>{' '}
                {teacherGradedCount}
              </p>
              <p>
                <span className="text-stone-500">Mode:</span> {gradingModeLabel}
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-xl border-stone-200 bg-white sm:col-span-2 lg:col-span-1">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Classes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {teacherClasses.map((c) => (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 hover:bg-stone-50"
                  >
                    <input
                      type="checkbox"
                      checked={assignedClassIds.includes(c.id)}
                      onChange={() => toggleClassAssignment(c.id)}
                      className="h-4 w-4 rounded border-stone-300"
                    />
                    <span className="text-sm font-medium text-stone-900">
                      {c.period ? `${c.name} (${c.period})` : c.name}
                    </span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {saveError && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {saveError}
          </div>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          <Button
            onClick={handlePublish}
            disabled={hasBlockingIssue || isSaving}
            className="bg-stone-900 hover:bg-stone-800"
          >
            {isSaving ? 'Saving…' : 'Publish'}
          </Button>
          <Button
            variant="outline"
            onClick={handleSaveAsDraft}
            disabled={isSaving}
          >
            {isSaving ? 'Saving…' : 'Save as draft'}
          </Button>
          <Button variant="outline" disabled>
            Schedule
          </Button>
          <Link href={draftId ? `/t/${classId}/assignments/new/editor?draftId=${draftId}` : `/t/${classId}/assignments/new/editor`}>
            <Button variant="ghost">Back to editor</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
