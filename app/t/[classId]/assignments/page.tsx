import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default async function AssignmentsPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  const assignments = await prisma.assignment.findMany({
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
  })

  // Calculate completion rates
  const classSize = await prisma.classMembership.count({
    where: {
      classId: params.classId,
      roleInClass: 'STUDENT',
    },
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
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Assignments</h1>
        </div>
        <Link href={`/t/${params.classId}/assignments/new`}>
          <Button>Create Assignment</Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {assignmentsWithStats.map((assignment) => (
          <Card key={assignment.id}>
            <CardHeader>
              <CardTitle>{assignment.title}</CardTitle>
              <CardDescription>
                {assignment.status} • {Math.round(assignment.completionRate)}% complete
                {assignment.dueAt &&
                  ` • Due: ${new Date(assignment.dueAt).toLocaleDateString()}`}
              </CardDescription>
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

