import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AssignmentDetailsClient } from './assignment-details-client'
import { formatAssignmentStatus } from '@/lib/utils'

export default async function AssignmentDetailPage({
  params,
}: {
  params: { classId: string; assignmentId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  const assignment = await prisma.assignment.findUnique({
    where: { id: params.assignmentId },
    include: {
      questions: {
        include: {
          skill: true,
          attempts: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  })

  if (!assignment || assignment.classId !== params.classId) {
    redirect(`/t/${params.classId}/assignments`)
  }

  const classSize = await prisma.classMembership.count({
    where: {
      classId: params.classId,
      roleInClass: 'STUDENT',
    },
  })

  // Calculate completion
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

  const completionRate = classSize > 0 ? (completedStudents / classSize) * 100 : 0

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <Link href={`/t/${params.classId}/assignments`}>
          <Button variant="ghost" className="mb-4">
            ← Back to Assignments
          </Button>
        </Link>
        <h1 className="text-3xl font-bold">{assignment.title}</h1>
        <p className="text-gray-600">
          Status: {formatAssignmentStatus(assignment.status)} • {Math.round(completionRate)}% complete
        </p>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Questions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{assignment.questions.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Completion</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{Math.round(completionRate)}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Due Date</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg">
              {assignment.dueAt
                ? new Date(assignment.dueAt).toLocaleDateString()
                : 'No due date'}
            </div>
          </CardContent>
        </Card>
      </div>

      <AssignmentDetailsClient
        assignment={assignment}
        classId={params.classId}
        completionRate={completionRate}
      />
    </main>
  )
}

