'use client'

import { useEffect, useRef } from 'react'
import {
  type AssignmentDraft,
  prepareQuestionsForSave,
} from '@/lib/create-assignment-mock'

export function useAssignmentDraftAutoSave(
  draftId: string | null | undefined,
  draft: AssignmentDraft,
  delayMs = 50,
  onCreateDraft?: (draft: AssignmentDraft) => Promise<string | null>
) {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevDraftRef = useRef<string>('')
  const creatingRef = useRef(false)

  useEffect(() => {
    const questionsToSave = prepareQuestionsForSave(draft.questions)
    const serialized = JSON.stringify({
      title: draft.title,
      dueAt: draft.dueAt,
      estimatedMinutes: draft.estimatedMinutes,
      questions: questionsToSave,
      sourceFiles: draft.sourceFiles,
      allowCalculator: draft.allowCalculator,
      allowNotes: draft.allowNotes,
    })

    if (serialized === prevDraftRef.current) return
    prevDraftRef.current = serialized

    if (timeoutRef.current) clearTimeout(timeoutRef.current)

    const doSave = () => {
      timeoutRef.current = null
      if (draftId) {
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
        }),
        }).catch((err) => console.error('Auto-save failed:', err))
      } else if (onCreateDraft && !creatingRef.current) {
        creatingRef.current = true
        onCreateDraft(draft).finally(() => {
          creatingRef.current = false
        })
      }
    }

    timeoutRef.current = setTimeout(doSave, delayMs)

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
        timeoutRef.current = null
        doSave()
      }
    }
  }, [draftId, draft, delayMs, onCreateDraft])
}
