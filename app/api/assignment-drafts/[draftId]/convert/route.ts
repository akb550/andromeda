import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

/**
 * Converts an AssignmentDraft to an Assignment (with Questions).
 * Called when user clicks "Save as draft" or "Publish" on the Assign step.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { draftId: string } }
) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { status } = await request.json().catch(() => ({}))
    const targetStatus = status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT'

    const draft = await prisma.assignmentDraft.findFirst({
      where: {
        id: params.draftId,
        teacherId: session.id,
      },
    })

    if (!draft) {
      return NextResponse.json({ error: 'Draft not found' }, { status: 404 })
    }

    const questions = JSON.parse(draft.questions) as Array<{
      type: string
      prompt: string
      options?: Array<{ id: string; text: string; isCorrect?: boolean }>
      answerKey?: {
        correctOptionId?: string
        expectedAnswers?: string[]
        numeric?: { value: number; tolerance?: number; units?: string }
        rubricText?: string
      }
      teacherGraded?: boolean
    }>

    const class_ = await prisma.class.findUnique({
      where: { id: draft.classId },
      select: { subject: true },
    })

    let defaultSkill = await prisma.skill.findFirst({
      where: { subject: class_?.subject ?? 'Algebra' },
    })
    if (!defaultSkill) {
      defaultSkill = await prisma.skill.findFirst()
    }
    if (!defaultSkill) {
      return NextResponse.json(
        { error: 'No skills found. Please add skills to the database.' },
        { status: 400 }
      )
    }

    const assignment = await prisma.assignment.create({
      data: {
        classId: draft.classId,
        title: draft.title || 'Untitled Assignment',
        dueAt: draft.dueAt,
        status: targetStatus,
        feedbackPolicy: 'PRACTICE',
        calculatorAllowed: draft.allowCalculator ?? true,
      },
    })

    for (const q of questions) {
      const questionType = mapQuestionType(q.type)
      const { choices, answerKey } = mapToQuestionFormat(q, questionType)

      await prisma.question.create({
        data: {
          assignmentId: assignment.id,
          type: questionType,
          prompt: q.prompt || '(No prompt)',
          choices,
          answerKey: JSON.stringify(answerKey),
          skillId: defaultSkill.id,
          difficulty: 3,
        },
      })
    }

    // Delete the draft once published so it no longer appears in the drafts list
    if (targetStatus === 'PUBLISHED') {
      await prisma.assignmentDraft.delete({
        where: { id: params.draftId },
      })
    }

    return NextResponse.json({
      assignment: {
        id: assignment.id,
        classId: assignment.classId,
        title: assignment.title,
        status: assignment.status,
      },
    })
  } catch (error) {
    console.error('Convert draft error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

function mapQuestionType(type: string): string {
  if (type === 'MCQ') return 'MCQ'
  if (type === 'NUMERIC') return 'NUMERIC'
  return 'SHORT'
}

function mapToQuestionFormat(
  q: {
    options?: Array<{ id: string; text: string; isCorrect?: boolean }>
    answerKey?: {
      correctOptionId?: string
      expectedAnswers?: string[]
      numeric?: { value: number; tolerance?: number }
      rubricText?: string
    }
  },
  questionType: string
): { choices: string | null; answerKey: object } {
  if (questionType === 'MCQ' && q.options?.length) {
    const choices = q.options.map((o) => o.text)
    const correct = q.answerKey?.correctOptionId
      ? q.options.find((o) => o.id === q.answerKey?.correctOptionId)?.text
      : q.options.find((o) => o.isCorrect)?.text ?? choices[0]
    return {
      choices: JSON.stringify(choices),
      answerKey: { type: 'multiple-choice', value: [correct] },
    }
  }

  if (questionType === 'NUMERIC' && q.answerKey?.numeric) {
    return {
      choices: null,
      answerKey: { type: 'numeric', value: q.answerKey.numeric.value },
    }
  }

  if (q.answerKey?.expectedAnswers?.length) {
    return {
      choices: null,
      answerKey: {
        type: 'expression',
        value: q.answerKey.expectedAnswers[0],
      },
    }
  }

  if (q.answerKey?.rubricText) {
    return {
      choices: null,
      answerKey: { type: 'rubric', value: q.answerKey.rubricText },
    }
  }

  return {
    choices: null,
    answerKey: { type: 'expression', value: '' },
  }
}
