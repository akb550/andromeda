import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'
import { getAllAssignmentProgress, hasMissingWork } from '@/lib/assignment-utils'
import { getWeakSkills } from '@/lib/performance-analytics'

export default async function StudentDetailPage({
  params,
}: {
  params: { classId: string; studentId: string }
}) {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
    select: { id: true, name: true },
  })

  if (!class_) redirect('/classes')

  const membership = await prisma.classMembership.findFirst({
    where: {
      classId: params.classId,
      userId: params.studentId,
      roleInClass: 'STUDENT',
    },
    include: {
      user: {
        select: { id: true, name: true, email: true },
      },
    },
  })

  if (!membership) redirect(`/t/${params.classId}/roster`)

  const student = membership.user

  const [progress, missingWork, weakSkills] = await Promise.all([
    getAllAssignmentProgress(student.id, params.classId),
    hasMissingWork(student.id, params.classId),
    getWeakSkills(student.id, params.classId),
  ])

  const completed = progress.filter((p) => p.status === 'completed').length
  const total = progress.length
  const completionRate = total > 0 ? completed / total : 0
  const averageAccuracy =
    progress.length > 0
      ? progress.reduce((sum, p) => sum + p.averageAccuracy, 0) / progress.length
      : 0

  const missingAssignments = progress.filter((p) => p.status !== 'completed')

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-center gap-4">
        <Link href={`/t/${params.classId}/roster`}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">{student.name}</h1>
          <p className="text-sm text-muted-foreground">{student.email}</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Overview</CardTitle>
            <CardDescription>Performance summary for {class_.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Completion Rate</span>
              <span className="font-medium">{Math.round(completionRate * 100)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Average Accuracy</span>
              <span className="font-medium">{Math.round(averageAccuracy * 100)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Missing Work</span>
              <span className={missingWork ? 'font-medium text-red-600' : 'font-medium'}>
                {missingWork ? 'Yes' : 'No'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Weak Skills</CardTitle>
            <CardDescription>Areas needing improvement</CardDescription>
          </CardHeader>
          <CardContent>
            {weakSkills.length > 0 ? (
              <div className="space-y-2">
                {weakSkills.slice(0, 5).map((skill) => (
                  <div
                    key={skill.skillId}
                    className="flex justify-between rounded-lg border p-2"
                  >
                    <span className="text-sm">{skill.skillName}</span>
                    <span className="text-sm font-medium text-red-600">
                      {Math.round(skill.accuracy * 100)}%
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No weak skill data yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Assignments</CardTitle>
          <CardDescription>
            {missingAssignments.length > 0
              ? `${missingAssignments.length} incomplete`
              : 'All assignments complete'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {progress.length > 0 ? (
            <div className="space-y-2">
              {progress.map((p) => (
                <div
                  key={p.assignmentId}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div>
                    <div className="font-medium">{p.title}</div>
                    <div className="text-sm text-muted-foreground">
                      {p.completedQuestions}/{p.totalQuestions} questions •{' '}
                      {Math.round(p.averageAccuracy * 100)}% accuracy
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${
                        p.status === 'completed'
                          ? 'bg-green-100 text-green-800'
                          : p.status === 'in-progress'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {p.status === 'completed'
                        ? 'Complete'
                        : p.status === 'in-progress'
                        ? 'In progress'
                        : 'Not started'}
                    </span>
                    <Link href={`/t/${params.classId}/assignments/${p.assignmentId}`}>
                      <Button variant="outline" size="sm">
                        View
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No assignments in this class.</p>
          )}
        </CardContent>
      </Card>

      <div className="mt-6">
        <Link href={`/t/${params.classId}/teaching-assistant`}>
          <Button variant="outline">
            Ask AI for intervention suggestions
          </Button>
        </Link>
      </div>
    </main>
  )
}
