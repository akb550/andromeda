import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import {
  startInfinitePracticeSession,
  generateNextBatch,
  recordPracticePerformance,
  getSessionStats,
  endSession,
} from '@/lib/ai/infinite-practice'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { action, classId, skillIds, sessionId, isCorrect, difficulty } = await request.json()

    if (action === 'start') {
      if (!classId) {
        return NextResponse.json(
          { error: 'Missing required field: classId' },
          { status: 400 }
        )
      }

      const result = await startInfinitePracticeSession(
        session.id,
        classId,
        skillIds,
        sessionId
      )

      return NextResponse.json(result)
    }

    if (action === 'next') {
      if (!sessionId) {
        return NextResponse.json(
          { error: 'Missing required field: sessionId' },
          { status: 400 }
        )
      }

      const count = parseInt(request.nextUrl.searchParams.get('count') || '5', 10)
      const questions = await generateNextBatch(sessionId as any, count)

      return NextResponse.json({ questions })
    }

    if (action === 'record') {
      if (!sessionId || typeof isCorrect !== 'boolean' || !difficulty) {
        return NextResponse.json(
          { error: 'Missing required fields: sessionId, isCorrect, difficulty' },
          { status: 400 }
        )
      }

      await recordPracticePerformance(sessionId, isCorrect, difficulty)
      const stats = getSessionStats(sessionId)

      return NextResponse.json({ stats })
    }

    if (action === 'stats') {
      if (!sessionId) {
        return NextResponse.json(
          { error: 'Missing required field: sessionId' },
          { status: 400 }
        )
      }

      const stats = getSessionStats(sessionId)
      if (!stats) {
        return NextResponse.json(
          { error: 'Session not found' },
          { status: 404 }
        )
      }

      return NextResponse.json({ stats })
    }

    if (action === 'end') {
      if (!sessionId) {
        return NextResponse.json(
          { error: 'Missing required field: sessionId' },
          { status: 400 }
        )
      }

      endSession(sessionId)
      return NextResponse.json({ success: true })
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Error in infinite practice API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

