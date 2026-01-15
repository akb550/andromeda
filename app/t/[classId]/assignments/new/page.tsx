import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { AssignmentCreator } from './assignment-creator'

export default async function NewAssignmentPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
  })

  if (!class_) redirect('/classes')

  const skills = await prisma.skill.findMany({
    where: { subject: class_.subject },
    orderBy: { name: 'asc' },
  })

  return <AssignmentCreator classId={params.classId} skills={skills} />
}

