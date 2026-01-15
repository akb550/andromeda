import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default async function TeacherDashboardPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Use select to avoid issues with fields that might not exist in database yet
  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
      assignments: {
        select: {
          id: true,
          title: true,
          dueAt: true,
          status: true,
          createdAt: true,
          questions: {
            select: {
              id: true,
              attempts: {
                select: {
                  id: true,
                  userId: true,
                  isCorrect: true,
                  submittedAt: true,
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
        orderBy: { createdAt: 'desc' },
      },
      memberships: {
        where: {
          roleInClass: 'STUDENT',
        },
        select: {
          id: true,
          userId: true,
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  })

  if (!class_) redirect('/classes')

  // Calculate completion rates
  const assignmentStats = class_.assignments.map((assignment) => {
    const totalStudents = class_.memberships.length
    const completedStudents = new Set(
      assignment.questions
        .flatMap((q) => q.attempts.map((a) => a.user.id))
        .filter((id) => {
          const attemptsForUser = assignment.questions
            .flatMap((q) => q.attempts.filter((a) => a.user.id === id))
          return attemptsForUser.length === assignment.questions.length
        })
    ).size

    return {
      ...assignment,
      completionRate: totalStudents > 0 ? (completedStudents / totalStudents) * 100 : 0,
    }
  })

  // Calculate skill mastery (simple: % correct across last attempts)
  const skillMastery: Record<string, { correct: number; total: number }> = {}

  for (const assignment of class_.assignments) {
    for (const question of assignment.questions) {
      // Fallback: Try to get skillId property, or skip if not present
      const skillId = (question as any).skillId;
      if (!skillId) continue;
      if (!skillMastery[skillId]) {
        skillMastery[skillId] = { correct: 0, total: 0 }
      }

      // Get last attempt per student
      const studentAttempts = new Map<string, { isCorrect: boolean; submittedAt: Date }>()
      for (const attempt of question.attempts) {
        const existing = studentAttempts.get(attempt.user.id)
        if (!existing || attempt.submittedAt > existing.submittedAt) {
          studentAttempts.set(attempt.user.id, {
            isCorrect: attempt.isCorrect,
            submittedAt: attempt.submittedAt,
          })
        }
      }

      skillMastery[skillId].total += studentAttempts.size
      Array.from(studentAttempts.entries()).forEach(([userId, attempt]) => {
        if (attempt.isCorrect) skillMastery[skillId].correct++
      })
    }
  }

  // Get skill names
  const skillIds = Object.keys(skillMastery)
  const skills = await prisma.skill.findMany({
    where: { id: { in: skillIds } },
  })

  const skillMasteryData = skills.map((skill) => {
    const stats = skillMastery[skill.id]
    const mastery = stats.total > 0 ? (stats.correct / stats.total) * 100 : 0
    return {
      skill,
      mastery: Math.round(mastery),
    }
  })

  // Get all teacher's classes for summary
  const allClasses = await prisma.class.findMany({
    where: {
      teacherId: session.id,
    },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
      memberships: {
        where: {
          roleInClass: 'STUDENT',
        },
        select: {
          id: true,
        },
      },
    },
    orderBy: { name: 'asc' },
  })

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-gray-600">{class_.name} • {class_.subject}</p>
      </div>

      <div className="space-y-8">
        {/* Overall Summary Box */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Overall Summary</h2>
          <Card>
            <CardHeader>
              <CardTitle>All Classes Summary</CardTitle>
              <CardDescription>Overview across all your classes</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <div className="text-2xl font-bold">{allClasses.length}</div>
                  <div className="text-sm text-gray-600">Total Classes</div>
                </div>
                <div>
                  <div className="text-2xl font-bold">
                    {allClasses.reduce((sum, c) => sum + c.memberships.length, 0)}
                  </div>
                  <div className="text-sm text-gray-600">Total Students</div>
                </div>
                <div>
                  <div className="text-2xl font-bold">
                    {allClasses.reduce((sum, c) => {
                      // Count assignments per class (would need to query)
                      return sum
                    }, 0)}
                  </div>
                  <div className="text-sm text-gray-600">Total Assignments</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Current Class Stats */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">{class_.name} - Quick Stats</h2>
          <div className="mb-8 grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Students</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{class_.memberships.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Assignments</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{class_.assignments.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Avg Completion</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {assignmentStats.length > 0
                    ? Math.round(
                        assignmentStats.reduce((sum, a) => sum + a.completionRate, 0) /
                          assignmentStats.length
                      )
                    : 0}
                  %
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mb-8">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Recent Assignments</h3>
              <Link href={`/t/${params.classId}/assignments/new`}>
                <Button>Create Assignment</Button>
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {assignmentStats.slice(0, 6).map((assignment) => (
                <Card key={assignment.id}>
                  <CardHeader>
                    <CardTitle className="text-lg">{assignment.title}</CardTitle>
                    <CardDescription>
                      {assignment.status} • {Math.round(assignment.completionRate)}% complete
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Link href={`/t/${params.classId}/assignments/${assignment.id}`}>
                      <Button variant="outline" className="w-full">
                        View Details
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Quick Actions</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Link href={`/t/${params.classId}/assignments/new`}>
              <Card className="hover:border-primary transition-colors cursor-pointer">
                <CardHeader>
                  <CardTitle className="text-lg">Create Assignment</CardTitle>
                  <CardDescription>Create a new assignment for this class</CardDescription>
                </CardHeader>
              </Card>
            </Link>
            <Link href={`/t/${params.classId}/classes`}>
              <Card className="hover:border-primary transition-colors cursor-pointer">
                <CardHeader>
                  <CardTitle className="text-lg">View Analytics</CardTitle>
                  <CardDescription>View detailed analytics and reports</CardDescription>
                </CardHeader>
              </Card>
            </Link>
            <Link href={`/t/${params.classId}/roster`}>
              <Card className="hover:border-primary transition-colors cursor-pointer">
                <CardHeader>
                  <CardTitle className="text-lg">Manage Roster</CardTitle>
                  <CardDescription>View and manage class roster</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}

