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

    const { classId, title, dueAt, status, skillSelections, questions } =
      await request.json()

    if (!classId || !title || !skillSelections || !questions) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Create assignment
    const assignment = await prisma.assignment.create({
      data: {
        classId,
        title,
        dueAt: dueAt ? new Date(dueAt) : null,
        status: status || 'DRAFT',
      },
    })

    // Link skills
    for (const selection of skillSelections) {
      await prisma.assignmentSkill.create({
        data: {
          assignmentId: assignment.id,
          skillId: selection.skillId,
        },
      })
    }

    // Create questions
    for (const q of questions) {
      await prisma.question.create({
        data: {
          assignmentId: assignment.id,
          type: q.type || 'SHORT',
          prompt: q.prompt,
          choices: q.choices,
          answerKey: q.answerKey,
          skillId: q.skillId,
          difficulty: q.difficulty || 3,
        },
      })
    }

    return NextResponse.json({ assignment })
  } catch (error) {
    console.error('Create assignment error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

