import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { TeachingAssistantClient } from './teaching-assistant-client'

export default async function TeachingAssistantPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Get all classes for the student
  const allClasses = await prisma.class.findMany({
    where: {
      memberships: {
        some: { userId: session.id },
      },
    },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
    },
    orderBy: {
      name: 'asc',
    },
  })

  if (allClasses.length === 0) redirect('/classes')

  // Get current class information
  const class_ = allClasses.find(c => c.id === params.classId) || allClasses[0]
  const currentClassId = params.classId === 'all' ? allClasses[0]?.id : params.classId

  // Get all skills used in the current class
  const skills = await prisma.skill.findMany({
    where: {
      questions: {
        some: {
          assignment: {
            classId: currentClassId,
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
    orderBy: {
      name: 'asc',
    },
  })

  return (
    <TeachingAssistantClient
      classId={currentClassId}
      className={class_.name}
      subject={class_.subject}
      skills={skills}
      allClasses={allClasses}
      currentClassId={params.classId === 'all' ? 'all' : params.classId}
    />
  )
}

