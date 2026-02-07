import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { predictSkillMastery, buildSkillDependencyGraph, getOptimalLearningSequence } from '@/lib/ai/skill-mastery'
import { generatePracticePlan } from '@/lib/ai/skill-practice-recommender'

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const skillId = searchParams.get('skillId')
    const classId = searchParams.get('classId') || undefined
    const action = searchParams.get('action') || 'predict'

    if (action === 'predict' && skillId) {
      const prediction = await predictSkillMastery(session.id, skillId, classId)
      return NextResponse.json({ prediction })
    }

    if (action === 'graph') {
      const skillIds = searchParams.get('skillIds')?.split(',') || []
      if (skillIds.length === 0) {
        return NextResponse.json(
          { error: 'skillIds required' },
          { status: 400 }
        )
      }

      const graph = await buildSkillDependencyGraph(skillIds, session.id, classId)
      return NextResponse.json({ graph })
    }

    if (action === 'sequence') {
      const skillIds = searchParams.get('skillIds')?.split(',') || []
      if (skillIds.length === 0) {
        return NextResponse.json(
          { error: 'skillIds required' },
          { status: 400 }
        )
      }

      const sequence = await getOptimalLearningSequence(skillIds, session.id, classId)
      return NextResponse.json({ sequence })
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Error in skill mastery API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { classId, skillIds } = await request.json()

    if (!classId) {
      return NextResponse.json(
        { error: 'Missing required field: classId' },
        { status: 400 }
      )
    }

    const plan = await generatePracticePlan(session.id, classId, skillIds)

    return NextResponse.json({ plan })
  } catch (error) {
    console.error('Error generating practice plan:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

