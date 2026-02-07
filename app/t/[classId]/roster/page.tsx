import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { RosterClient } from './roster-client'

export default async function RosterPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  const [class_, allClasses] = await Promise.all([
    prisma.class.findUnique({
      where: { id: params.classId },
      include: {
        memberships: {
          where: { roleInClass: 'STUDENT' },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
          orderBy: {
            user: {
              name: 'asc',
            },
          },
        },
      },
    }),
    prisma.class.findMany({
      where: { teacherId: session.id },
      select: { id: true, name: true, subject: true, period: true },
      orderBy: { name: 'asc' },
    }),
  ])

  if (!class_) redirect('/classes')

  return (
    <RosterClient
      class_={class_}
      allClasses={allClasses}
      currentClassId={params.classId}
      currentClassName={class_.name}
      currentClassSubject={class_.subject}
      currentClassPeriod={class_.period}
      pageType="roster"
    />
  )
}

