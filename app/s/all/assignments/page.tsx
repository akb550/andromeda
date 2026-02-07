import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { AssignmentsClient } from '@/app/s/[classId]/assignments/assignments-client'
import { ClassSelector } from '@/app/s/[classId]/dashboard/class-selector'
import { MissingWorkPopup } from '@/components/missing-work-popup'
import { AlertCircle } from 'lucide-react'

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

  // Get missing work (past due incomplete assignments) across all classes
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const missingWork = allClasses.flatMap((cls) =>
    cls.assignments
      .filter((a) => {
        const hasAttempts = a.questions.some((q) => q.attempts.length > 0)
        const isIncomplete = !hasAttempts || a.questions.some((q) => q.attempts.length === 0)
        if (!a.dueAt || !isIncomplete) return false
        const dueDate = new Date(a.dueAt)
        dueDate.setHours(0, 0, 0, 0)
        return dueDate.getTime() < today.getTime()
      })
      .map((a) => ({ ...a, classId: cls.id, className: cls.name }))
  )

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
      <div className="mb-6 flex items-start justify-between gap-4">
        <h1 className="text-3xl font-bold">Assignments</h1>
        <div className="flex items-center gap-4">
          {missingWork.length > 0 && (
            <MissingWorkPopup
              items={missingWork.map((a) => ({
                id: a.id,
                title: a.title,
                dueAt: a.dueAt ? a.dueAt.toISOString() : null,
                classId: a.classId,
                className: a.className,
                questions: a.questions,
              }))}
              trigger={
                <div className="flex-shrink-0 bg-red-600 text-white px-3 py-1.5 rounded-md shadow border border-red-700">
                  <div className="flex items-center gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5" />
                    <div>
                      <div className="text-sm font-semibold">Missing Work</div>
                      <div className="text-xs opacity-90">
                        {missingWork.length} {missingWork.length === 1 ? 'assignment' : 'assignments'} past due
                      </div>
                    </div>
                  </div>
                </div>
              }
              triggerClassName="flex-shrink-0"
            />
          )}
          <ClassSelector
            classes={allClasses}
            currentClassId="all"
            currentClassName="All Classes"
            showAllClassesOption={true}
            pageType="assignments"
          />
        </div>
      </div>

      <AssignmentsClient
        assignments={allAssignments}
        userId={session.id}
        classId="all"
      />
    </main>
  )
}

