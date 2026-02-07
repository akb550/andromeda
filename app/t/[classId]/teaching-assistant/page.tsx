import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { TeacherTeachingAssistantClient } from './teacher-teaching-assistant-client'

export default async function TeacherTeachingAssistantPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  const [class_, allClasses] = await Promise.all([
    prisma.class.findUnique({
      where: { id: params.classId },
      select: { id: true, name: true, subject: true, period: true },
    }),
    prisma.class.findMany({
      where: { teacherId: session.id },
      select: { id: true, name: true, subject: true, period: true },
      orderBy: { name: 'asc' },
    }),
  ])

  if (!class_) redirect('/classes')

  return (
    <TeacherTeachingAssistantClient
      classId={params.classId}
      className={class_.name}
      classSubject={class_.subject}
      classPeriod={class_.period}
      allClasses={allClasses}
      pageType="teaching-assistant"
    />
  )
}
