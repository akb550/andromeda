import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { AssignmentsClient } from '@/app/s/[classId]/assignments/assignments-client'
import { ClassSelector } from '@/app/s/[classId]/dashboard/class-selector'

export default async function AllClassesAssignmentsPage() {
  const session = await getSession()
  if (!session || session.role !== 'STUDENT') redirect('/login')

  // Get all user's classes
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
    orderBy: { name: 'asc' },
  })

  // Combine all assignments from all classes with class info
  const allAssignments = allClasses.flatMap((cls) =>
    cls.assignments.map((assignment) => ({
      ...assignment,
      classId: cls.id,
      className: cls.name,
      dueAt: assignment.dueAt ? assignment.dueAt.toISOString() : null,
    }))
  )

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold">Assignments</h1>
        <ClassSelector
          classes={allClasses}
          currentClassId="all"
          currentClassName="All Classes"
          showAllClassesOption={true}
          pageType="assignments"
        />
      </div>

      <AssignmentsClient
        assignments={allAssignments}
        userId={session.id}
        classId="all"
      />
    </main>
  )
}

