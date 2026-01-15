import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { generateJoinCode, getJoinCodeExpiration } from '@/lib/utils'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { name, subject, period } = await request.json()

    if (!name || !subject) {
      return NextResponse.json(
        { error: 'Name and subject are required' },
        { status: 400 }
      )
    }

    const class_ = await prisma.class.create({
      data: {
        name,
        subject,
        period: period || null,
        teacherId: session.id,
        joinCode: generateJoinCode(),
        joinCodeExpiresAt: getJoinCodeExpiration(),
      },
    })

    // Add teacher as member
    await prisma.classMembership.create({
      data: {
        classId: class_.id,
        userId: session.id,
        roleInClass: 'TEACHER',
      },
    })

    return NextResponse.json({ class: class_ })
  } catch (error) {
    console.error('Create class error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const classes = await prisma.class.findMany({
      where: {
        memberships: {
          some: {
            userId: session.id,
          },
        },
      },
      include: {
        teacher: {
          select: {
            name: true,
          },
        },
      },
    })

    return NextResponse.json({ classes })
  } catch (error) {
    console.error('Get classes error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

