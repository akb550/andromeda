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

    const { joinCode } = await request.json()

    if (!joinCode) {
      return NextResponse.json(
        { error: 'Join code is required' },
        { status: 400 }
      )
    }

    const class_ = await prisma.class.findUnique({
      where: {
        joinCode: joinCode.toUpperCase(),
      },
    })

    if (!class_) {
      return NextResponse.json(
        { error: 'Invalid join code' },
        { status: 404 }
      )
    }

    if (new Date() > class_.joinCodeExpiresAt) {
      return NextResponse.json(
        { error: 'Join code has expired' },
        { status: 400 }
      )
    }

    // Check if already a member
    const existing = await prisma.classMembership.findUnique({
      where: {
        classId_userId: {
          classId: class_.id,
          userId: session.id,
        },
      },
    })

    if (existing) {
      return NextResponse.json(
        { error: 'Already a member of this class' },
        { status: 400 }
      )
    }

    await prisma.classMembership.create({
      data: {
        classId: class_.id,
        userId: session.id,
        roleInClass: 'STUDENT',
      },
    })

    return NextResponse.json({ classId: class_.id })
  } catch (error) {
    console.error('Join class error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

