import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { diagnoseMistake } from '@/lib/error-diagnosis'
import { updateSpacedRepetitionItem, initializeSpacedRepetitionForAssignment } from '@/lib/spaced-repetition'
import { updateFocusConcepts } from '@/lib/personalization-engine'

function checkAnswer(response: string, answerKey: string): boolean {
  try {
    const answer = JSON.parse(answerKey)
    const userAnswer = response.trim()

    if (answer.type === 'numeric') {
      return Math.abs(parseFloat(userAnswer) - answer.value) < 0.01
    }

    if (answer.type === 'ordered-pair') {
      const parts = userAnswer.split(',').map((s) => s.trim())
      if (parts.length !== 2) return false
      const x = parseFloat(parts[0])
      const y = parseFloat(parts[1])
      return (
        Math.abs(x - answer.value.x) < 0.01 &&
        Math.abs(y - answer.value.y) < 0.01
      )
    }

    if (answer.type === 'expression') {
      // Simple expression matching (for MVP, just compare strings)
      return userAnswer.toLowerCase().replace(/\s+/g, '') === answer.value.toLowerCase().replace(/\s+/g, '')
    }

    // MCQ or short answer
    if (answer.type === 'multiple-choice' && Array.isArray(answer.value)) {
      return answer.value.includes(userAnswer)
    }

    return userAnswer.toLowerCase() === answer.value.toLowerCase()
  } catch {
    return false
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { questionId, assignmentId, response } = await request.json()

    if (!questionId || !assignmentId || !response) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const question = await prisma.question.findUnique({
      where: { id: questionId },
      include: {
        skill: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!question) {
      return NextResponse.json(
        { error: 'Question not found' },
        { status: 404 }
      )
    }

    const isCorrect = checkAnswer(response, question.answerKey)

    // Get previous attempts for this question by this user
    const previousAttempts = await prisma.attempt.findMany({
      where: {
        questionId,
        userId: session.id,
      },
      orderBy: {
        submittedAt: 'desc',
      },
    })

    // Diagnose mistake if incorrect
    let mistakeType: string | null = null
    if (!isCorrect) {
      try {
        const diagnosis = diagnoseMistake(
          question,
          {
            response: JSON.stringify({ value: response }),
            submittedAt: new Date(),
          },
          previousAttempts.map((a) => ({
            response: a.response,
            isCorrect: a.isCorrect,
            submittedAt: a.submittedAt,
          }))
        )
        mistakeType = diagnosis.type
      } catch (error) {
        console.error('Error diagnosing mistake:', error)
      }
    }

    const attempt = await (prisma.attempt as any).create({
      data: {
        questionId,
        userId: session.id,
        assignmentId,
        response: JSON.stringify({ value: response }),
        isCorrect,
        mistakeType: mistakeType || undefined,
      },
    })

    // Get assignment and class info for spaced repetition
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      select: {
        classId: true,
      },
    })

    if (assignment) {
      // Update spaced repetition item
      try {
        await updateSpacedRepetitionItem(
          session.id,
          assignment.classId,
          questionId,
          question.skillId,
          isCorrect,
          1.0 // We don't track per-question accuracy yet, use 1.0 if correct
        )
      } catch (error) {
        console.error('Error updating spaced repetition:', error)
        // Don't fail the request if spaced repetition update fails
      }

      // Check if this is the last question in the assignment
      const allQuestions = await prisma.question.findMany({
        where: { assignmentId },
        include: {
          attempts: {
            where: { userId: session.id },
            orderBy: { submittedAt: 'desc' },
            take: 1,
          },
        },
      })

      const allCompleted = allQuestions.every(
        (q) => q.attempts.length > 0 && q.attempts[0].isCorrect
      )

      // If assignment is complete, initialize spaced repetition for all questions
      // and update focus concepts
      if (allCompleted) {
        try {
          await initializeSpacedRepetitionForAssignment(
            session.id,
            assignment.classId,
            assignmentId
          )
          
          // Update focus concepts based on performance
          await updateFocusConcepts(session.id, assignment.classId)
        } catch (error) {
          console.error('Error initializing spaced repetition or updating focus concepts:', error)
          // Don't fail the request
        }
      }
    }

    return NextResponse.json({
      attempt,
      isCorrect,
    })
  } catch (error) {
    console.error('Create attempt error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

