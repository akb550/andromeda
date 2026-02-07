import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { TeacherClassSelector } from '@/app/t/[classId]/dashboard/teacher-class-selector'
import { formatAssignmentStatus } from '@/lib/utils'

export default async function TeacherAllAssignmentsPage() {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  const allClasses = await prisma.class.findMany({
    where: { teacherId: session.id },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
      memberships: {
        where: { roleInClass: 'STUDENT' },
        select: { id: true },
      },
      assignments: {
        include: {
          questions: {
            include: {
              attempts: {
                include: {
                  user: { select: { id: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
    orderBy: { name: 'asc' },
  })

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const overdueAssignments = allClasses.flatMap((cls) =>
    cls.assignments
      .filter((a) => a.dueAt && new Date(a.dueAt).setHours(0, 0, 0, 0) < today.getTime())
      .map((a) => ({
        ...a,
        classId: cls.id,
        className: cls.name,
        completionRate:
          cls.memberships.length > 0
            ? (new Set(
                a.questions
                  .flatMap((q) => q.attempts.map((at) => at.user.id))
                  .filter((id) => {
                    const attemptsPerUser = a.questions.flatMap((q) =>
                      q.attempts.filter((at) => at.user.id === id)
                    )
                    return attemptsPerUser.length === a.questions.length
                  })
              ).size /
                cls.memberships.length) *
              100
            : 0,
      }))
  )

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <h1 className="text-3xl font-bold">Assignments</h1>
        <div className="flex items-center gap-4">
          {overdueAssignments.length > 0 && (
            <div className="flex-shrink-0 bg-amber-600 text-white px-3 py-1.5 rounded-md shadow border border-amber-700">
              <div className="text-sm font-semibold">
                {overdueAssignments.length} overdue
              </div>
            </div>
          )}
          <TeacherClassSelector
            classes={allClasses.map((c) => ({
              id: c.id,
              name: c.name,
              subject: c.subject,
              period: c.period,
            }))}
            currentClassId="all"
            currentClassName="All Classes"
            pageType="assignments"
          />
          {allClasses.length > 0 && (
            <Link href={`/t/${allClasses[0].id}/assignments/new`}>
              <Button>Create Assignment</Button>
            </Link>
          )}
        </div>
      </div>

      <div className="space-y-8">
        {allClasses.map((cls) => {
          const classSize = cls.memberships.length
          const assignmentsWithStats = cls.assignments.map((a) => {
            const completed = new Set(
              a.questions
                .flatMap((q) => q.attempts.map((at) => at.user.id))
                .filter((id) => {
                  const attemptsPerUser = a.questions.flatMap((q) =>
                    q.attempts.filter((at) => at.user.id === id)
                  )
                  return attemptsPerUser.length === a.questions.length
                })
            ).size
            return {
              ...a,
              completionRate: classSize > 0 ? (completed / classSize) * 100 : 0,
            }
          })

          return (
            <div key={cls.id}>
              <h2 className="text-xl font-semibold mb-4">{cls.name}</h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {assignmentsWithStats.map((assignment) => (
                  <Card key={assignment.id}>
                    <CardHeader>
                      <CardTitle className="text-lg">{assignment.title}</CardTitle>
                      <CardDescription>
                        {formatAssignmentStatus(assignment.status)} • {Math.round(assignment.completionRate)}% complete
                        {assignment.dueAt &&
                          ` • Due: ${new Date(assignment.dueAt).toLocaleDateString()}`}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Link href={`/t/${cls.id}/assignments/${assignment.id}`}>
                        <Button variant="outline" className="w-full">
                          View Details
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                ))}
              </div>
              {cls.assignments.length === 0 && (
                <Card>
                  <CardContent className="py-8 text-center">
                    <p className="text-gray-600 mb-4">No assignments in this class.</p>
                    <Link href={`/t/${cls.id}/assignments/new`}>
                      <Button>Create Assignment</Button>
                    </Link>
                  </CardContent>
                </Card>
              )}
            </div>
          )
        })}
      </div>
    </main>
  )
}
