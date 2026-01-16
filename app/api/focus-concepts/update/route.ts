import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { updateFocusConcepts } from '@/lib/personalization-engine'

/**
 * POST /api/focus-concepts/update
 * Update focus concepts based on current performance
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { classId } = await request.json()

    if (!classId) {
      return NextResponse.json(
        { error: 'Missing classId' },
        { status: 400 }
      )
    }

    await updateFocusConcepts(session.id, classId)

    // Get updated focus concepts
    const focusConcepts = await prisma.focusConcept.findMany({
      where: {
        userId: session.id,
        classId,
      },
      include: {
        skill: true,
      },
      orderBy: {
        priority: 'desc',
      },
    })

    return NextResponse.json({ focusConcepts })
  } catch (error) {
    console.error('Update focus concepts error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

