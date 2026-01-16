import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { getPerformanceTrend } from '@/lib/performance-analytics'

/**
 * GET /api/performance/trend
 * Get performance trend over time for the current user
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const classId = searchParams.get('classId') || undefined
    const skillId = searchParams.get('skillId') || undefined
    const weeks = parseInt(searchParams.get('weeks') || '4', 10)

    const trend = await getPerformanceTrend(session.id, weeks, classId, skillId)
    return NextResponse.json({ trend })
  } catch (error) {
    console.error('Get performance trend error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


