import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { generateReviewPlan } from '@/lib/ai'

export async function POST(req: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return new NextResponse('Unauthorized', { status: 401 })
    }

    const { classId, availableTime } = await req.json()

    // Generate plan
    const plan = await generateReviewPlan(session.id, classId, availableTime || 15)

    return NextResponse.json({ plan })
  } catch (error) {
    console.error('Error generating review plan:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}

