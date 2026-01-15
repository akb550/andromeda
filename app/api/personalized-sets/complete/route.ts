import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { setId } = await request.json()

    if (!setId) {
      return NextResponse.json(
        { error: 'Missing setId' },
        { status: 400 }
      )
    }

    const personalizedSet = await prisma.personalizedSet.update({
      where: {
        id: setId,
        userId: session.id, // Ensure user owns the set
      },
      data: {
        status: 'DONE',
      },
    })

    return NextResponse.json({ set: personalizedSet })
  } catch (error) {
    console.error('Complete personalized set error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

