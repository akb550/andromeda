import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { AssignmentsClient } from './assignments-client'
import { ClassSelector } from '@/app/s/[classId]/dashboard/class-selector'

export default async function StudentAssignmentsPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Handle "all classes" view - redirect to all assignments page
  if (params.classId === 'all') {
    redirect('/s/all/assignments')
  }

  // Get current class
  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
    select: {
      id: true,
      name: true,
      assignments: {
        where: {
          status: { in: ['LOCKED', 'PUBLISHED'] },
        },
        select: {
          id: true,
          title: true,
          dueAt: true,
          questions: {
            select: {
              id: true,
              attempts: {
                where: { userId: session.id },
                select: {
                  userId: true,
                },
              },
            },
          },
        },
        orderBy: { dueAt: 'asc' },
      },
    },
  })

  if (!class_) redirect('/classes')

  // Get all user's classes for selector
  const allClasses = await prisma.class.findMany({
    where: {
      memberships: {
        some: {
          userId: session.id,
        },
      },
    },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
    },
    orderBy: { name: 'asc' },
  })

  // Convert Date to string for client component
  const assignmentsForClient = class_.assignments.map((a) => ({
    ...a,
    dueAt: a.dueAt ? a.dueAt.toISOString() : null,
  }))

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold">Assignments</h1>
        <ClassSelector 
          classes={allClasses} 
          currentClassId={params.classId} 
          currentClassName={class_.name}
          showAllClassesOption={true}
          pageType="assignments"
        />
      </div>

      <AssignmentsClient
        assignments={assignmentsForClient}
        userId={session.id}
        classId={params.classId}
      />
    </main>
  )
}

