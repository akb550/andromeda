import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { identifyWeaknesses } from '@/lib/ai'

export async function POST(req: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return new NextResponse('Unauthorized', { status: 401 })
    }

    const { classId } = await req.json()

    // Run analysis
    const weaknesses = await identifyWeaknesses(session.id, classId)

    return NextResponse.json({ weaknesses })
  } catch (error) {
    console.error('Error analyzing weaknesses:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}

