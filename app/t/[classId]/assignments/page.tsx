import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { TeacherClassSelector } from '@/app/t/[classId]/dashboard/teacher-class-selector'
import { DeleteAssignmentButton } from './delete-assignment-button'
import { formatAssignmentStatus } from '@/lib/utils'
import { Pencil } from 'lucide-react'

export default async function AssignmentsPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  const [class_, assignments, drafts] = await Promise.all([
    prisma.class.findUnique({
      where: { id: params.classId },
      select: { name: true, subject: true, period: true },
    }),
    prisma.assignment.findMany({
      where: { classId: params.classId },
      include: {
        questions: {
          include: {
            attempts: {
              include: {
                user: {
                  select: {
                    id: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.assignmentDraft.findMany({
      where: {
        teacherId: session.id,
        classId: params.classId,
      },
      orderBy: { updatedAt: 'desc' },
    }),
  ])

  if (!class_) redirect('/classes')

  // Calculate completion rates
  const classSize = await prisma.classMembership.count({
    where: {
      classId: params.classId,
      roleInClass: 'STUDENT',
    },
  })

  const allClasses = await prisma.class.findMany({
    where: { teacherId: session.id },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
    },
    orderBy: { name: 'asc' },
  })

  const assignmentsWithStats = assignments.map((assignment) => {
    const completedStudents = new Set(
      assignment.questions
        .flatMap((q) => q.attempts.map((a) => a.user.id))
        .filter((id) => {
          const attemptsForUser = assignment.questions.flatMap((q) =>
            q.attempts.filter((a) => a.user.id === id)
          )
          return attemptsForUser.length === assignment.questions.length
        })
    ).size

    return {
      ...assignment,
      completionRate: classSize > 0 ? (completedStudents / classSize) * 100 : 0,
    }
  })

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Assignments</h1>
        <div className="flex items-center gap-4">
          <TeacherClassSelector
            classes={allClasses}
            currentClassId={params.classId}
            currentClassName={class_.name}
            currentClassSubject={class_.subject}
            currentClassPeriod={class_.period}
            pageType="assignments"
          />
          <Link href={`/t/${params.classId}/assignments/new`}>
            <Button>Create Assignment</Button>
          </Link>
        </div>
      </div>

      {drafts.length > 0 && (
        <div className="mb-10">
          <h2 className="mb-4 text-lg font-semibold text-muted-foreground">Drafts</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {drafts.map((draft) => {
              const questionCount = (() => {
                try {
                  const q = JSON.parse(draft.questions || '[]')
                  return Array.isArray(q) ? q.length : 0
                } catch {
                  return 0
                }
              })()
              return (
                <Card
                  key={draft.id}
                  className="border-dashed border-amber-500/50 bg-amber-50/30 dark:bg-amber-950/20"
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base">
                        {draft.title || 'Untitled draft'}
                      </CardTitle>
                      <Badge variant="secondary" className="shrink-0 text-xs">
                        Draft
                      </Badge>
                    </div>
                    <CardDescription>
                      {questionCount} questions
                      {draft.updatedAt &&
                        ` • Edited ${new Date(draft.updatedAt).toLocaleDateString()}`}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Link
                      href={`/t/${params.classId}/assignments/new/editor?draftId=${draft.id}`}
                    >
                      <Button variant="default" className="w-full gap-2">
                        <Pencil className="h-4 w-4" />
                        Continue editing
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {drafts.length > 0 && (
        <h2 className="mb-4 text-lg font-semibold text-muted-foreground">
          Published
        </h2>
      )}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {assignmentsWithStats.map((assignment) => (
          <Card key={assignment.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <CardTitle>{assignment.title}</CardTitle>
                  <CardDescription>
                    {formatAssignmentStatus(assignment.status)} • {Math.round(assignment.completionRate)}% complete
                    {assignment.dueAt &&
                      ` • Due: ${new Date(assignment.dueAt).toLocaleDateString()}`}
                  </CardDescription>
                </div>
                <DeleteAssignmentButton
                  assignmentId={assignment.id}
                  assignmentTitle={assignment.title}
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <div className="text-sm text-gray-600">
                  {assignment.questions.length} questions
                </div>
              </div>
              <Link href={`/t/${params.classId}/assignments/${assignment.id}`}>
                <Button variant="outline" className="w-full">
                  View Details
                </Button>
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      {assignments.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="mb-4 text-gray-600">No assignments yet.</p>
            <Link href={`/t/${params.classId}/assignments/new`}>
              <Button>Create Your First Assignment</Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </main>
  )
}

