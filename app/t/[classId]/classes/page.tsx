import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { getAllAssignmentProgress, hasMissingWork } from '@/lib/assignment-utils'
import { ClassInsightAI } from '@/components/class-insight-ai'

export default async function TeacherClassesPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Get current class - use select to avoid querying fields that might not exist in database
  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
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
          userId: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
      assignments: {
        select: {
          id: true,
          title: true,
          status: true,
          dueAt: true,
          createdAt: true,
          questions: {
            select: {
              id: true,
              skillId: true,
              attempts: {
                select: {
                  id: true,
                  userId: true,
                  isCorrect: true,
                  submittedAt: true,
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
      },
    },
  })

  if (!class_) redirect('/classes')

  // Get all teacher's classes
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

  // Calculate analytics for current class
  const classSize = class_.memberships.length
  const totalAssignments = class_.assignments.length
  
  // Calculate completion rates
  const assignmentStats = class_.assignments.map((assignment) => {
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

  const avgCompletion = assignmentStats.length > 0
    ? Math.round(assignmentStats.reduce((sum, a) => sum + a.completionRate, 0) / assignmentStats.length)
    : 0

  // Calculate skill mastery
  const skillMastery: Record<string, { correct: number; total: number }> = {}
  for (const assignment of class_.assignments) {
    for (const question of assignment.questions) {
      // Fallback: Try to get skillId property, or skip if not present
      const skillId = (question as any).skillId
      if (!skillId) continue
      if (!skillMastery[skillId]) {
        skillMastery[skillId] = { correct: 0, total: 0 }
      }
      const studentAttempts = new Map<string, { isCorrect: boolean }>()
      for (const attempt of question.attempts) {
        const existing = studentAttempts.get(attempt.user.id)
        if (!existing) {
          studentAttempts.set(attempt.user.id, { isCorrect: attempt.isCorrect })
        }
      }
      skillMastery[skillId].total += studentAttempts.size
      Array.from(studentAttempts.values()).forEach((attempt) => {
        if (attempt.isCorrect) skillMastery[skillId].correct++
      })
    }
  }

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

  // At-risk students: completion < 70%, accuracy < 60%, or missing work
  const studentsAtRisk: Array<{
    id: string
    name: string
    completionRate: number
    averageAccuracy: number
    missingWork: boolean
  }> = []
  for (const m of class_.memberships) {
    const user = m.user
    const progress = await getAllAssignmentProgress(user.id, class_.id)
    const completed = progress.filter((p) => p.status === 'completed').length
    const total = progress.length
    const completionRate = total > 0 ? (completed / total) * 100 : 0
    const averageAccuracy =
      progress.length > 0
        ? progress.reduce((sum, p) => sum + p.averageAccuracy, 0) / progress.length
        : 0
    const missing = await hasMissingWork(user.id, class_.id)
    if (completionRate < 70 || averageAccuracy < 60 || missing) {
      studentsAtRisk.push({
        id: user.id,
        name: user.name,
        completionRate,
        averageAccuracy: averageAccuracy * 100,
        missingWork: missing,
      })
    }
  }

  const topClassIssues = [...skillMasteryData]
    .filter((s) => s.mastery < 70)
    .sort((a, b) => a.mastery - b.mastery)
    .slice(0, 10)

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">My Classes</h1>
        <p className="text-gray-600">Manage your classes and view analytics</p>
      </div>

      <div className="space-y-8">
        {/* All Classes */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">All Classes</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {allClasses.map((cls) => (
              <Link
                key={cls.id}
                href={cls.id === params.classId ? '#' : `/t/${cls.id}/classes`}
              >
                <Card className={cls.id === params.classId ? 'border-primary' : 'hover:border-primary transition-colors'}>
                  <CardHeader>
                    <CardTitle className="text-lg">{cls.name}</CardTitle>
                    <CardDescription>{cls.subject} {cls.period && `• ${cls.period}`}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-gray-600">
                      {cls.memberships.length} students
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* Analytics for Current Class */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Analytics: {class_.name}</h2>
          
          {/* Summary Stats */}
          <div className="mb-6 grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Students</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{classSize}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Assignments</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{totalAssignments}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Avg Completion</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{avgCompletion}%</div>
              </CardContent>
            </Card>
          </div>

          {/* Skill Mastery Heatmap */}
          <div className="mb-6">
            <h3 className="mb-3 text-lg font-medium">Skill Mastery</h3>
            <Card>
              <CardContent className="pt-6">
                {skillMasteryData.length > 0 ? (
                  <div className="space-y-4">
                    {skillMasteryData.map(({ skill, mastery }) => (
                      <div key={skill.id}>
                        <div className="mb-2 flex justify-between text-sm">
                          <span>{skill.name}</span>
                          <span>{mastery}%</span>
                        </div>
                        <div className="h-4 w-full rounded-full bg-gray-200">
                          <div
                            className={`h-4 rounded-full transition-all ${
                              mastery >= 70
                                ? 'bg-green-500'
                                : mastery >= 50
                                ? 'bg-yellow-500'
                                : 'bg-red-500'
                            }`}
                            style={{ width: `${mastery}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-4 text-center text-gray-600">No skill data yet</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* At-Risk Students */}
          <div className="mb-6">
            <h3 className="mb-3 text-lg font-medium">At-Risk Students</h3>
            <Card>
              <CardContent className="pt-6 space-y-4">
                {studentsAtRisk.length > 0 ? (
                  <>
                    <div className="space-y-2">
                      {studentsAtRisk.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between rounded-lg border p-3"
                        >
                          <div>
                            <p className="font-medium">{s.name}</p>
                            <p className="text-sm text-muted-foreground">
                              Completion: {Math.round(s.completionRate)}% · Accuracy: {Math.round(s.averageAccuracy)}%
                              {s.missingWork && ' · Missing work'}
                            </p>
                          </div>
                          <Link href={`/t/${params.classId}/roster/${s.id}`}>
                            <Button variant="outline" size="sm">View details</Button>
                          </Link>
                        </div>
                      ))}
                    </div>
                    <ClassInsightAI classId={params.classId} focus="atRisk" />
                  </>
                ) : (
                  <>
                    <p className="text-muted-foreground">No students currently at risk.</p>
                    <ClassInsightAI classId={params.classId} focus="atRisk" />
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Top Class Issues */}
          <div>
            <h3 className="mb-3 text-lg font-medium">Top Class Issues</h3>
            <Card>
              <CardContent className="pt-6 space-y-4">
                {topClassIssues.length > 0 ? (
                  <>
                    <div className="space-y-2">
                      {topClassIssues.map(({ skill, mastery }) => (
                        <div
                          key={skill.id}
                          className="flex items-center justify-between rounded-lg border p-3"
                        >
                          <span className="font-medium">{skill.name}</span>
                          <span className={`text-sm font-medium ${
                            mastery < 50 ? 'text-red-600' : 'text-yellow-600'
                          }`}>
                            {mastery}% mastery
                          </span>
                        </div>
                      ))}
                    </div>
                    <ClassInsightAI classId={params.classId} focus="topIssues" />
                  </>
                ) : (
                  <>
                    <p className="text-muted-foreground">No major skill gaps identified yet.</p>
                    <ClassInsightAI classId={params.classId} focus="topIssues" />
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  )
}
