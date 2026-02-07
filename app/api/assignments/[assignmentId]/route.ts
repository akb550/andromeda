import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

export async function DELETE(
  _request: Request,
  { params }: { params: { assignmentId: string } }
) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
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

    await prisma.assignment.delete({
      where: { id: params.assignmentId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete assignment error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
