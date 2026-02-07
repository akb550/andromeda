import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { AssignStepClient } from './assign-step-client'

export default async function NewAssignmentAssignPage({
  params,
  searchParams,
}: {
  params: { classId: string }
  searchParams: { draftId?: string }
}) {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  const [class_, allClasses] = await Promise.all([
    prisma.class.findUnique({
      where: { id: params.classId },
      select: { name: true, period: true },
    }),
    prisma.class.findMany({
      where: { teacherId: session.id },
      select: { id: true, name: true, period: true },
      orderBy: { name: 'asc' },
    }),
  ])

  const className = class_?.name ?? 'Class'
  const classPeriod = class_?.period ?? null

  return (
    <AssignStepClient
      classId={params.classId}
      className={className}
      classPeriod={classPeriod}
      teacherClasses={allClasses}
      draftId={searchParams.draftId}
    />
  )
}
