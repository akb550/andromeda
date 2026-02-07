import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { getReviewRecommendations } from '@/lib/ai/review-engine'

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const classId = searchParams.get('classId') || undefined
    const limit = parseInt(searchParams.get('limit') || '20', 10)

    const plan = await getReviewRecommendations(session.id, classId, limit)

    return NextResponse.json(plan)
  } catch (error) {
    console.error('Error getting review recommendations:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

