import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { getAllPracticeSets } from '@/lib/practice-set-utils'

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const classId = searchParams.get('classId')

    if (!classId) {
      return NextResponse.json(
        { error: 'Missing classId' },
        { status: 400 }
      )
    }

    if (classId !== 'all') {
      const membership = await prisma.classMembership.findUnique({
        where: {
          classId_userId: {
            classId,
            userId: session.id,
          },
        },
      })

      if (!membership) {
        return NextResponse.json(
          { error: 'Access denied' },
          { status: 403 }
        )
      }
    }

    const practiceSets = classId === 'all'
      ? await getAllPracticeSets(session.id)
      : await getAllPracticeSets(session.id, classId)

    const classMap = new Map<string, { name: string; subject: string }>()
    if (classId === 'all') {
      const classes = await prisma.class.findMany({
        where: {
          memberships: {
            some: { userId: session.id },
          },
        },
        select: {
          id: true,
          name: true,
          subject: true,
        },
      })
      classes.forEach((cls) => classMap.set(cls.id, { name: cls.name, subject: cls.subject }))
    }

    const items = practiceSets.flatMap((set) =>
      set.items.map((item) => ({
        setId: set.setId,
        classId: set.classId,
        className: classId === 'all' ? classMap.get(set.classId)?.name : undefined,
        classSubject: classId === 'all' ? classMap.get(set.classId)?.subject : undefined,
        skillId: item.skillId,
        skillName: item.skillName,
        questionPrompt: item.questionPrompt,
        difficulty: item.difficulty,
        createdAt: set.createdAt,
      }))
    )

    return NextResponse.json({ items })
  } catch (error: any) {
    console.error('Error fetching practice history items:', error)
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

