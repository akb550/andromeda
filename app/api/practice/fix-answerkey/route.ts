import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

/**
 * API endpoint to fix answerKeys in practice sessions
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return new NextResponse('Unauthorized', { status: 401 })
    }

    const { sessionId, questionId, correctedAnswerKey } = await req.json()

    if (!sessionId || !questionId || !correctedAnswerKey) {
      return new NextResponse('Missing required fields', { status: 400 })
    }

    // Update the answerKey in the infinite practice session
    try {
      if ((prisma as any).infinitePracticeSession) {
        const dbSession = await (prisma as any).infinitePracticeSession.findUnique({
          where: { id: sessionId, userId: session.id },
        })

        if (dbSession) {
          const questions = JSON.parse(dbSession.questions)
          const updatedQuestions = questions.map((q: any) => {
            // Match by question ID or by prompt if ID doesn't match
            if (q.id === questionId || q.skillId === questionId || 
                (q.prompt && questions.findIndex((q2: any) => q2.prompt === q.prompt) === questions.findIndex((q2: any) => q2.id === questionId))) {
              return { ...q, answerKey: correctedAnswerKey }
            }
            return q
          })

          await (prisma as any).infinitePracticeSession.update({
            where: { id: sessionId },
            data: {
              questions: JSON.stringify(updatedQuestions),
              updatedAt: new Date(),
            },
          })

          return NextResponse.json({ success: true })
        }
      }
    } catch (error) {
      console.error('Error fixing answerKey in infinite practice session:', error)
    }

    // Also try to update in personalized set items
    try {
      await prisma.personalizedSetItem.updateMany({
        where: {
          id: questionId,
          personalizedSet: {
            userId: session.id,
          },
        },
        data: {
          answerKey: JSON.stringify(correctedAnswerKey),
        },
      })
    } catch (error) {
      console.error('Error fixing answerKey in personalized set:', error)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error fixing answerKey:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}

