import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return new NextResponse('Unauthorized', { status: 401 })
    }

    const { sessionId } = await req.json()

    if (!sessionId) {
      return new NextResponse('Session ID required', { status: 400 })
    }

    // Update session status to completed (if database model exists)
    if ((prisma as any).infinitePracticeSession) {
      await (prisma as any).infinitePracticeSession.update({
        where: {
          id: sessionId,
          userId: session.id, // Ensure user owns the session
        },
        data: {
          status: 'COMPLETED',
        },
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error completing practice session:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}

