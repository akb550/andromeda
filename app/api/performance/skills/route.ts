import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { calculateSkillPerformance, getWeakSkills } from '@/lib/performance-analytics'

/**
 * GET /api/performance/skills
 * Get skill performance for the current user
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
    const weakOnly = searchParams.get('weakOnly') === 'true'

    if (weakOnly) {
      const weakSkills = await getWeakSkills(session.id, classId)
      return NextResponse.json({ skills: weakSkills })
    }

    const performance = await calculateSkillPerformance(session.id, classId, skillId)
    return NextResponse.json({ skills: performance })
  } catch (error) {
    console.error('Get performance error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


