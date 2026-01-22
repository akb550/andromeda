import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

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

    const classes = classId === 'all'
      ? await prisma.class.findMany({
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
          orderBy: { name: 'asc' },
        })
      : await prisma.class.findMany({
          where: {
            id: classId,
            memberships: {
              some: { userId: session.id },
            },
          },
          select: {
            id: true,
            name: true,
            subject: true,
          },
          take: 1,
        })

    if (classes.length === 0) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      )
    }

    const skillsByClass = await Promise.all(
      classes.map(async (cls) => {
        const skills = await prisma.skill.findMany({
          where: {
            questions: {
              some: {
                assignment: {
                  classId: cls.id,
                },
              },
            },
          },
          select: {
            id: true,
            name: true,
            description: true,
            subject: true,
          },
          orderBy: { name: 'asc' },
        })

        return skills.map((skill) => ({
          ...skill,
          classId: cls.id,
          className: cls.name,
          classSubject: cls.subject,
        }))
      })
    )

    const skills = skillsByClass.flat()
    return NextResponse.json({ skills })
  } catch (error: any) {
    console.error('Error fetching skills:', error)
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

