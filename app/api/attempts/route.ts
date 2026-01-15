import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { diagnoseMistake } from '@/lib/error-diagnosis'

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

