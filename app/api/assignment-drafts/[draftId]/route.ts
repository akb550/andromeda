import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

export async function GET(
  _request: NextRequest,
  { params }: { params: { draftId: string } }
) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const draft = await prisma.assignmentDraft.findFirst({
      where: {
        id: params.draftId,
        teacherId: session.id,
      },
    })

    if (!draft) {
      return NextResponse.json({ error: 'Draft not found' }, { status: 404 })
    }

    return NextResponse.json(
      {
        draft: {
          id: draft.id,
          classId: draft.classId,
          title: draft.title,
          dueAt: draft.dueAt,
          estimatedMinutes: draft.estimatedMinutes,
          questions: JSON.parse(draft.questions),
          sourceFiles: JSON.parse(draft.sourceFiles),
          assignedClassIds: JSON.parse(draft.assignedClassIds),
          allowCalculator: draft.allowCalculator,
          allowNotes: draft.allowNotes,
        },
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          Pragma: 'no-cache',
        },
      }
    )
  } catch (error) {
    console.error('Get assignment draft error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { draftId: string } }
) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const existing = await prisma.assignmentDraft.findFirst({
      where: {
        id: params.draftId,
        teacherId: session.id,
      },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Draft not found' }, { status: 404 })
    }

    const body = await request.json()
    const updateData: Record<string, unknown> = { updatedAt: new Date() }

    if (body.title !== undefined) updateData.title = body.title
    if (body.dueAt !== undefined) updateData.dueAt = body.dueAt ? new Date(body.dueAt) : null
    if (body.estimatedMinutes !== undefined) updateData.estimatedMinutes = body.estimatedMinutes
    if (body.questions !== undefined) updateData.questions = JSON.stringify(body.questions)
    if (body.sourceFiles !== undefined) updateData.sourceFiles = JSON.stringify(body.sourceFiles)
    if (body.assignedClassIds !== undefined)
      updateData.assignedClassIds = JSON.stringify(body.assignedClassIds)
    if (body.allowCalculator !== undefined) updateData.allowCalculator = body.allowCalculator
    if (body.allowNotes !== undefined) updateData.allowNotes = body.allowNotes

    const draft = await prisma.assignmentDraft.update({
      where: { id: params.draftId },
      data: updateData,
    })

    return NextResponse.json(
      {
        draft: {
          id: draft.id,
          classId: draft.classId,
          title: draft.title,
          dueAt: draft.dueAt,
          estimatedMinutes: draft.estimatedMinutes,
          questions: JSON.parse(draft.questions),
          sourceFiles: JSON.parse(draft.sourceFiles),
          assignedClassIds: JSON.parse(draft.assignedClassIds),
          allowCalculator: draft.allowCalculator,
          allowNotes: draft.allowNotes,
        },
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          Pragma: 'no-cache',
        },
      }
    )
  } catch (error) {
    console.error('Update assignment draft error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
