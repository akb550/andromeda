import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { AssignmentsClient } from './assignments-client'
import { ClassSelector } from '@/app/s/[classId]/dashboard/class-selector'
import { AlertCircle } from 'lucide-react'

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

  // Get missing work (past due incomplete assignments)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const missingWork = class_.assignments.filter((a) => {
    const hasAttempts = a.questions.some((q) => q.attempts.length > 0)
    const isIncomplete = !hasAttempts || a.questions.some((q) => q.attempts.length === 0)
    if (!a.dueAt || !isIncomplete) return false
    const dueDate = new Date(a.dueAt)
    dueDate.setHours(0, 0, 0, 0)
    return dueDate.getTime() < today.getTime()
  })

  // Convert Date to string for client component
  const assignmentsForClient = class_.assignments.map((a) => ({
    ...a,
    dueAt: a.dueAt ? a.dueAt.toISOString() : null,
  }))

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <h1 className="text-3xl font-bold">Assignments</h1>
        <div className="flex items-center gap-4">
          {missingWork.length > 0 && (
            <div className="flex-shrink-0 bg-red-600 text-white px-6 py-3 rounded-lg shadow-lg border-2 border-red-700">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5" />
                <div>
                  <div className="font-semibold">Missing Work</div>
                  <div className="text-sm opacity-90">
                    {missingWork.length} {missingWork.length === 1 ? 'assignment' : 'assignments'} past due
                  </div>
                </div>
              </div>
            </div>
          )}
          <ClassSelector 
            classes={allClasses} 
            currentClassId={params.classId} 
            currentClassName={class_.name}
            showAllClassesOption={true}
            pageType="assignments"
          />
        </div>
      </div>

      <AssignmentsClient
        assignments={assignmentsForClient}
        userId={session.id}
        classId={params.classId}
      />
    </main>
  )
}

