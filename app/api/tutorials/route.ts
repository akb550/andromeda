import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { getTutorialsForSkill, getTutorialsForClass } from '@/lib/tutorials'

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const classId = searchParams.get('classId')
    const skillId = searchParams.get('skillId')

    if (!classId) {
      return NextResponse.json(
        { error: 'Missing classId' },
        { status: 400 }
      )
    }

    const tutorials = skillId
      ? await getTutorialsForSkill(session.id, classId, skillId)
      : await getTutorialsForClass(session.id, classId)

    return NextResponse.json({ tutorials })
  } catch (error: any) {
    console.error('Error fetching tutorials:', error)
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

