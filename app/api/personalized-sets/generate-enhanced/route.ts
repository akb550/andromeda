import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { generatePersonalizedSet, updateFocusConcepts } from '@/lib/personalization-engine'

/**
 * POST /api/personalized-sets/generate-enhanced
 * Generate an enhanced personalized practice set using the new personalization engine
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { classId, config } = await request.json()

    if (!classId) {
      return NextResponse.json(
        { error: 'Missing classId' },
        { status: 400 }
      )
    }

    // Update focus concepts first
    await updateFocusConcepts(session.id, classId)

    // Generate personalized set
    const result = await generatePersonalizedSet(session.id, classId, config || {})

    return NextResponse.json({ set: result })
  } catch (error) {
    console.error('Generate enhanced personalized set error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


