import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      classId,
      title,
      questions,
      sourceFiles,
      estimatedMinutes,
      allowCalculator,
      allowNotes,
    } = body

    if (!classId) {
      return NextResponse.json({ error: 'classId required' }, { status: 400 })
    }

    const draft = await prisma.assignmentDraft.create({
      data: {
        teacherId: session.id,
        classId,
        title: title ?? '',
        questions: JSON.stringify(questions ?? []),
        sourceFiles: JSON.stringify(sourceFiles ?? []),
        estimatedMinutes: estimatedMinutes ?? 30,
        allowCalculator: allowCalculator ?? true,
        allowNotes: allowNotes ?? true,
      },
    })

    return NextResponse.json({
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
    })
  } catch (error) {
    console.error('Create assignment draft error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
