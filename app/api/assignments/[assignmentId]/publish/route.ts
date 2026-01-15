import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

export async function POST(
  request: NextRequest,
  { params }: { params: { assignmentId: string } }
) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: params.assignmentId },
      include: {
        class: {
          include: {
            memberships: {
              where: {
                userId: session.id,
                roleInClass: 'TEACHER',
              },
            },
          },
        },
      },
    })

    if (!assignment || assignment.class.memberships.length === 0) {
      return NextResponse.json(
        { error: 'Assignment not found or unauthorized' },
        { status: 404 }
      )
    }

    const updated = await prisma.assignment.update({
      where: { id: params.assignmentId },
      data: {
        status: 'LOCKED',
      },
    })

    return NextResponse.json({ assignment: updated })
  } catch (error) {
    console.error('Publish assignment error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

