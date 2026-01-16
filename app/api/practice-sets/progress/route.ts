import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import {
  getPracticeSetProgress,
  getAllPracticeSets,
  getPracticeSetAnalytics,
} from '@/lib/practice-set-utils'

/**
 * GET /api/practice-sets/progress
 * Get practice set progress for the current user
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const setId = searchParams.get('setId')
    const classId = searchParams.get('classId') || undefined
    const analytics = searchParams.get('analytics') === 'true'

    if (analytics) {
      const stats = await getPracticeSetAnalytics(session.id, classId)
      return NextResponse.json({ analytics: stats })
    }

    if (setId) {
      const progress = await getPracticeSetProgress(setId, session.id)
      if (!progress) {
        return NextResponse.json(
          { error: 'Practice set not found' },
          { status: 404 }
        )
      }
      return NextResponse.json({ progress })
    }

    const allSets = await getAllPracticeSets(session.id, classId)
    return NextResponse.json({ practiceSets: allSets })
  } catch (error) {
    console.error('Get practice set progress error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


