import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { classId, userId } = await request.json()

    if (!classId || !userId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Verify teacher owns the class
    const class_ = await prisma.class.findUnique({
      where: { id: classId },
      include: {
        memberships: {
          where: {
            userId: session.id,
            roleInClass: 'TEACHER',
          },
        },
      },
    })

    if (!class_ || class_.memberships.length === 0) {
      return NextResponse.json(
        { error: 'Class not found or unauthorized' },
        { status: 404 }
      )
    }

    // Check if already a member
    const existing = await prisma.classMembership.findUnique({
      where: {
        classId_userId: {
          classId,
          userId,
        },
      },
    })

    if (existing) {
      return NextResponse.json(
        { error: 'Student already in class' },
        { status: 400 }
      )
    }

    await prisma.classMembership.create({
      data: {
        classId,
        userId,
        roleInClass: 'STUDENT',
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Add student error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

