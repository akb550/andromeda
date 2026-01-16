import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { getDueReviewItems, getReviewStatistics } from '@/lib/spaced-repetition'

/**
 * GET /api/spaced-repetition/reviews
 * Get items due for spaced repetition review
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const classId = searchParams.get('classId') || undefined
    const stats = searchParams.get('stats') === 'true'

    if (stats) {
      const statistics = await getReviewStatistics(session.id, classId)
      return NextResponse.json({ statistics })
    }

    const items = await getDueReviewItems(session.id, classId)
    return NextResponse.json({ items })
  } catch (error) {
    console.error('Get spaced repetition reviews error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


