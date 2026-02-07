'use client'

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react'
import type {
  AssignmentDraft,
  AssignmentQuestion,
  SourceFile,
} from '@/lib/create-assignment-mock'

const MAX_UNDO_HISTORY = 50

interface CreateAssignmentContextValue {
  draft: AssignmentDraft
  setDraft: (draft: AssignmentDraft) => void
  updateDraft: (updates: Partial<AssignmentDraft>) => void
  updateQuestion: (id: string, updates: Partial<AssignmentQuestion>) => void
  addQuestion: () => void
  deleteQuestion: (id: string) => void
  duplicateQuestion: (id: string) => void
  moveQuestion: (id: string, direction: 'up' | 'down') => void
  reorderQuestions: (questionIds: string[]) => void
  setSourceFiles: (files: SourceFile[]) => void
  undo: () => void
  canUndo: boolean
  pushUndoHistory: () => void
}

const CreateAssignmentContext = createContext<CreateAssignmentContextValue | null>(
  null
)

export function useCreateAssignment() {
  const ctx = useContext(CreateAssignmentContext)
  if (!ctx) throw new Error('useCreateAssignment must be used within CreateAssignmentProvider')
  return ctx
}

interface CreateAssignmentProviderProps {
  initialDraft: AssignmentDraft
  children: ReactNode
}

export function CreateAssignmentProvider({
  initialDraft,
  children,
}: CreateAssignmentProviderProps) {
  const [draft, setDraftState] = useState<AssignmentDraft>(initialDraft)
  const historyRef = useRef<AssignmentDraft[]>([])
  const isUndoingRef = useRef(false)
  const draftRef = useRef(draft)
  const [, setHistoryVersion] = useState(0)

  draftRef.current = draft

  const setDraft = useCallback((d: AssignmentDraft) => {
    setDraftState(d)
  }, [])

  const pushUndoHistory = useCallback(() => {
    if (isUndoingRef.current) return
    historyRef.current = [
      ...historyRef.current.slice(-(MAX_UNDO_HISTORY - 1)),
      JSON.parse(JSON.stringify(draftRef.current)),
    ]
    setHistoryVersion((v) => v + 1)
  }, [])

  const undo = useCallback(() => {
    const prev = historyRef.current.pop()
    if (!prev) return
    isUndoingRef.current = true
    setDraftState(prev)
    setHistoryVersion((v) => v + 1)
    setTimeout(() => {
      isUndoingRef.current = false
    }, 0)
  }, [])

  const canUndo = historyRef.current.length > 0

  const updateDraft = useCallback((updates: Partial<AssignmentDraft>) => {
    setDraftState((prev) => ({ ...prev, ...updates }))
  }, [])

  const updateQuestion = useCallback(
    (id: string, updates: Partial<AssignmentQuestion>) => {
      setDraftState((prev) => ({
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === id ? { ...q, ...updates } : q
        ),
      }))
    },
    []
  )

  const addQuestion = useCallback(() => {
    pushUndoHistory()
    setDraftState((prev) => {
      const maxOrder = Math.max(0, ...prev.questions.map((q) => q.order))
      const newQ: AssignmentQuestion = {
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        order: maxOrder + 1,
        subjectTag: 'math',
        type: 'SHORT_ANSWER',
        prompt: '',
        images: [],
        answerKey: null,
        verificationStatus: 'unverified',
        confidence: 'low',
      }
      return {
        ...prev,
        questions: [...prev.questions, newQ].sort((a, b) => a.order - b.order),
      }
    })
  }, [pushUndoHistory])

  const deleteQuestion = useCallback(
    (id: string) => {
      pushUndoHistory()
      setDraftState((prev) => {
        const filtered = prev.questions.filter((q) => q.id !== id)
        return {
          ...prev,
          questions: filtered
            .map((q, i) => ({ ...q, order: i + 1 }))
            .sort((a, b) => a.order - b.order),
        }
      })
    },
    [pushUndoHistory]
  )

  const duplicateQuestion = useCallback(
    (id: string) => {
      const q = draftRef.current.questions.find((x) => x.id === id)
      if (!q) return
      pushUndoHistory()
      setDraftState((prev) => {
        const newQ: AssignmentQuestion = {
          ...q,
          id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          order: prev.questions.length + 1,
          answerKey: null,
          answerKeySource: undefined,
          approvalStatus: undefined,
          verificationStatus: 'unverified',
          confidence: 'low',
        }
        return {
          ...prev,
          questions: [...prev.questions, newQ].sort((a, b) => a.order - b.order),
        }
      })
    },
    [pushUndoHistory]
  )

  const moveQuestion = useCallback(
    (id: string, direction: 'up' | 'down') => {
      pushUndoHistory()
      setDraftState((prev) => {
        const idx = prev.questions.findIndex((q) => q.id === id)
        if (idx < 0) return prev
        const newIdx = direction === 'up' ? idx - 1 : idx + 1
        if (newIdx < 0 || newIdx >= prev.questions.length) return prev
        const arr = [...prev.questions]
        ;[arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]]
        return {
          ...prev,
          questions: arr.map((q, i) => ({ ...q, order: i + 1 })),
        }
      })
    },
    [pushUndoHistory]
  )

  const reorderQuestions = useCallback(
    (questionIds: string[]) => {
      pushUndoHistory()
      setDraftState((prev) => {
        const byId = new Map(prev.questions.map((q) => [q.id, q]))
        const reordered = questionIds
          .map((id) => byId.get(id))
          .filter(Boolean) as AssignmentQuestion[]
        return {
          ...prev,
          questions: reordered.map((q, i) => ({ ...q, order: i + 1 })),
        }
      })
    },
    [pushUndoHistory]
  )

  const setSourceFiles = useCallback((files: SourceFile[]) => {
    setDraftState((prev) => ({ ...prev, sourceFiles: files }))
  }, [])

  const value: CreateAssignmentContextValue = {
    draft,
    setDraft,
    updateDraft,
    updateQuestion,
    addQuestion,
    deleteQuestion,
    duplicateQuestion,
    moveQuestion,
    reorderQuestions,
    setSourceFiles,
    undo,
    canUndo: historyRef.current.length > 0,
    pushUndoHistory,
  }

  return (
    <CreateAssignmentContext.Provider value={value}>
      {children}
    </CreateAssignmentContext.Provider>
  )
}
