/**
 * Mock data and types for the Create Assignment flow.
 * UI-first; no real OCR/LLM calls.
 */

export type QuestionType =
  | 'MCQ'
  | 'SHORT_ANSWER'
  | 'NUMERIC'
  | 'MULTI_PART'
  | 'TEACHER_GRADED'
  | 'HOTSPOT'

export type SubjectTag = 'math' | 'non-math'

export type AnswerKeySource = 'teacher_manual' | 'teacher_file' | 'ai_suggested'

export type ApprovalStatus = 'unapproved' | 'approved'

export type VerificationStatus = 'unverified' | 'verified' | 'needs_review'

export type Confidence = 'low' | 'medium' | 'high'

export type QuestionStatus =
  | 'OK'
  | 'Needs Key'
  | 'AI Suggested'
  | 'Needs Review'
  | 'Teacher-Graded'

export interface SourceArtifact {
  page?: number
  rawText?: string
  cropImageUrl?: string
}

export interface McqOption {
  id: string
  text: string
  isCorrect: boolean
}

export interface NumericAnswerKey {
  value: number
  tolerance?: number
  units?: string
}

export interface AnswerKey {
  // MCQ
  correctOptionId?: string
  // Short Answer
  expectedAnswers?: string[]
  rubricNotes?: string
  // Numeric
  numeric?: NumericAnswerKey
  // Teacher-Graded: no strict key
  rubricText?: string
}

export interface AssignmentQuestion {
  id: string
  order: number
  subjectTag: SubjectTag
  type: QuestionType
  /** When true, question is graded manually (rubric); overrides auto-grading */
  teacherGraded?: boolean
  prompt: string
  images: string[]
  /** For image-based question: prompt is "Image block", image is the prompt */
  isImageBasedQuestion?: boolean
  options?: McqOption[]
  answerKey: AnswerKey | null
  answerKeySource?: AnswerKeySource
  approvalStatus?: ApprovalStatus
  verificationStatus: VerificationStatus
  confidence: Confidence
  sourceArtifact?: SourceArtifact
  /** For mock: is currently being processed for key generation */
  _generatingKey?: boolean
}

export interface SourceFile {
  id: string
  name: string
  size: number
  type: string
  /** Mock URL for preview */
  url?: string
}

export interface AssignmentDraft {
  id: string
  title: string
  classId: string
  dueAt: string | null
  estimatedMinutes: number
  sourceFiles: SourceFile[]
  questions: AssignmentQuestion[]
  gradingMode: 'Auto' | 'Teacher' | 'Mixed'
  allowCalculator?: boolean
  allowNotes?: boolean
}

/**
 * Prepares questions for DB persistence. Removes only transient UI field (_generatingKey).
 * Preserves ALL editor state: id, order, subjectTag, type, teacherGraded, prompt, images,
 * options, answerKey, answerKeySource, approvalStatus, verificationStatus, confidence,
 * sourceArtifact, isImageBasedQuestion.
 */
export function prepareQuestionsForSave(
  questions: AssignmentQuestion[]
): Omit<AssignmentQuestion, '_generatingKey'>[] {
  return questions.map((q) => {
    const { _generatingKey, ...rest } = q
    return rest as Omit<AssignmentQuestion, '_generatingKey'>
  })
}

export interface StudentForAssignment {
  id: string
  name: string
  hasMissing: boolean
}

// ─── Mock factories ────────────────────────────────────────────────────────

const lorem =
  'Solve for $x$: $2x + 5 = 15$. Show your work.\n\n[Image: worksheet diagram]'

function makeQuestion(
  overrides: Partial<AssignmentQuestion> & { order: number }
): AssignmentQuestion {
  const id = overrides.id ?? `q-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  const subjectTag = overrides.subjectTag ?? 'math'
  const type = overrides.type ?? 'SHORT_ANSWER'
  const hasKey = !!overrides.answerKey
  const verificationStatus = overrides.verificationStatus ?? 'unverified'
  const confidence = overrides.confidence ?? 'medium'

  let status: QuestionStatus = 'Needs Key'
  if (type === 'TEACHER_GRADED' || overrides.teacherGraded) status = 'Teacher-Graded'
  else if (hasKey && subjectTag === 'math') {
    if (overrides.approvalStatus === 'approved') status = 'OK'
    else if (overrides.answerKeySource === 'ai_suggested') status = 'AI Suggested'
    else status = 'OK'
  } else if (hasKey && subjectTag === 'non-math') {
    if (verificationStatus === 'verified' && confidence === 'high') {
      status = 'OK'
    } else {
      status = 'Needs Review'
    }
  }

  const { order, ...rest } = overrides
  return {
    id,
    order,
    subjectTag,
    type,
    prompt: overrides.prompt ?? lorem,
    images: overrides.images ?? [],
    options: overrides.options,
    answerKey: overrides.answerKey ?? null,
    answerKeySource: overrides.answerKeySource,
    approvalStatus: overrides.approvalStatus,
    verificationStatus,
    confidence,
    sourceArtifact: overrides.sourceArtifact ?? {
      page: 1,
      rawText: 'Original extracted text snippet for teacher trust.',
    },
    teacherGraded: overrides.teacherGraded,
    ...rest,
  }
}

/** Create a mock AssignmentDraft with 8–15 questions for the editor. */
export function createMockDraft(classId: string, className: string): AssignmentDraft {
  const questions: AssignmentQuestion[] = [
    makeQuestion({
      order: 1,
      subjectTag: 'math',
      type: 'SHORT_ANSWER',
      prompt: 'Solve for $x$: $2x + 5 = 15$.',
      answerKey: { expectedAnswers: ['5', 'x = 5'] },
      answerKeySource: 'ai_suggested',
      approvalStatus: 'unapproved',
      verificationStatus: 'verified',
      confidence: 'high',
    }),
    makeQuestion({
      order: 2,
      subjectTag: 'math',
      type: 'MCQ',
      prompt: 'Which value satisfies $3y - 4 = 11$?',
      options: [
        { id: 'a', text: '$y = 3$', isCorrect: false },
        { id: 'b', text: '$y = 5$', isCorrect: true },
        { id: 'c', text: '$y = 7$', isCorrect: false },
      ],
      answerKey: { correctOptionId: 'b' },
      answerKeySource: 'teacher_manual',
      approvalStatus: 'approved',
      verificationStatus: 'verified',
      confidence: 'high',
    }),
    makeQuestion({
      order: 3,
      subjectTag: 'math',
      type: 'NUMERIC',
      prompt: 'What is $\\frac{1}{2} + \\frac{1}{4}$? (as decimal)',
      answerKey: { numeric: { value: 0.75, tolerance: 0.01 } },
      answerKeySource: 'ai_suggested',
      approvalStatus: 'unapproved',
      verificationStatus: 'verified',
      confidence: 'high',
    }),
    makeQuestion({
      order: 4,
      subjectTag: 'non-math',
      type: 'SHORT_ANSWER',
      prompt: 'Define "photosynthesis" in one sentence.',
      answerKey: {
        expectedAnswers: ['Process by which plants convert light into chemical energy'],
        rubricNotes: 'Accept variations mentioning plants, light, and energy.',
      },
      answerKeySource: 'ai_suggested',
      verificationStatus: 'verified',
      confidence: 'high',
    }),
    makeQuestion({
      order: 5,
      subjectTag: 'math',
      type: 'SHORT_ANSWER',
      prompt: 'Factor: $x^2 - 9$.',
      answerKey: null,
      verificationStatus: 'unverified',
      confidence: 'low',
    }),
    makeQuestion({
      order: 6,
      subjectTag: 'math',
      type: 'SHORT_ANSWER',
      teacherGraded: true,
      prompt: 'Explain the steps to solve $|2x - 3| = 7$. Show all work.',
      answerKey: { rubricText: 'Full credit for correct algebraic steps and both solutions.' },
      verificationStatus: 'verified',
      confidence: 'medium',
    }),
    makeQuestion({
      order: 7,
      subjectTag: 'non-math',
      type: 'MCQ',
      prompt: 'What is the capital of France?',
      options: [
        { id: 'a', text: 'London', isCorrect: false },
        { id: 'b', text: 'Paris', isCorrect: true },
        { id: 'c', text: 'Berlin', isCorrect: false },
      ],
      answerKey: null,
      verificationStatus: 'unverified',
      confidence: 'low',
    }),
    makeQuestion({
      order: 8,
      subjectTag: 'math',
      type: 'NUMERIC',
      prompt: 'The area of a circle with radius 5 is _____ (use $\\pi \\approx 3.14$).',
      answerKey: null,
      verificationStatus: 'unverified',
      confidence: 'low',
    }),
    makeQuestion({
      order: 9,
      subjectTag: 'math',
      type: 'HOTSPOT',
      prompt: 'Click on the point where $y = 2x + 1$ crosses the y-axis.',
      images: ['/placeholder-diagram.png'],
      answerKey: null,
      verificationStatus: 'unverified',
      confidence: 'low',
    }),
    makeQuestion({
      order: 10,
      subjectTag: 'non-math',
      type: 'SHORT_ANSWER',
      prompt: 'Name two renewable energy sources.',
      answerKey: {
        expectedAnswers: ['solar', 'wind', 'hydro', 'geothermal'],
        rubricNotes: 'Accept any two valid examples.',
      },
      answerKeySource: 'ai_suggested',
      verificationStatus: 'needs_review',
      confidence: 'medium',
    }),
  ]

  return {
    id: `draft-${Date.now()}`,
    title: `Homework - ${className}`,
    classId,
    dueAt: null,
    estimatedMinutes: 30,
    sourceFiles: [],
    questions,
    gradingMode: 'Mixed',
    allowCalculator: true,
    allowNotes: true,
  }
}

/** Compute question status from question fields. */
export function getQuestionStatus(q: AssignmentQuestion): QuestionStatus {
  if (q.teacherGraded || q.type === 'TEACHER_GRADED') return 'Teacher-Graded'
  if (!q.answerKey) return 'Needs Key'
  if (q.subjectTag === 'math') {
    if (q.approvalStatus === 'approved') return 'OK'
    if (q.answerKeySource === 'ai_suggested') return 'AI Suggested'
    return 'OK'
  }
  if (q.verificationStatus === 'verified' && q.confidence === 'high') return 'OK'
  return 'Needs Review'
}

/** Mock students for Assign step */
export const MOCK_STUDENTS: StudentForAssignment[] = [
  { id: 's1', name: 'Jake Smith', hasMissing: false },
  { id: 's2', name: 'Emily Johnson', hasMissing: false },
  { id: 's3', name: 'Michael Davis', hasMissing: true },
  { id: 's4', name: 'Sarah Lee', hasMissing: false },
  { id: 's5', name: 'Daniel Martinez', hasMissing: true },
  { id: 's6', name: 'Rachel Green', hasMissing: false },
]

/** Mock classes for selector */
export const MOCK_CLASSES = [
  { id: '1', name: 'Algebra I', subject: 'Algebra I', period: 'Period 1' },
  { id: '2', name: 'Geometry', subject: 'Geometry', period: 'Period 2' },
]
