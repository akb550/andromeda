import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getAllAssignmentProgress, hasMissingWork } from '@/lib/assignment-utils'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { TeacherClassSelector } from '@/app/t/[classId]/dashboard/teacher-class-selector'

export default async function TeacherInsightsPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
    include: {
      memberships: {
        where: { roleInClass: 'STUDENT' },
        include: {
          user: true,
        },
      },
      assignments: {
        where: { status: 'PUBLISHED' },
        include: {
          questions: {
            include: {
              attempts: true,
              skill: true,
            },
          },
        },
      },
    },
  })

  if (!class_) redirect('/classes')

  const students = class_.memberships.map((m) => m.user)
  const studentIds = new Set(students.map((s) => s.id))

  // Calculate per-student mastery for each skill, then average across students
  // This gives equal weight to each student (not biased by attempt count)
  const skillPerStudent: Map<
    string,
    { skillName: string; studentMasteries: Map<string, { correct: number; total: number }> }
  > = new Map()

  for (const assignment of class_.assignments) {
    for (const question of assignment.questions) {
      const skillId = question.skillId
      const skillName = question.skill?.name || 'Unknown'

      if (!skillPerStudent.has(skillId)) {
        skillPerStudent.set(skillId, {
          skillName,
          studentMasteries: new Map(),
        })
      }

      const skill = skillPerStudent.get(skillId)!
      for (const attempt of question.attempts) {
        const uid = attempt.userId
        if (!skill.studentMasteries.has(uid)) {
          skill.studentMasteries.set(uid, { correct: 0, total: 0 })
        }
        const s = skill.studentMasteries.get(uid)!
        s.total++
        if (attempt.isCorrect) s.correct++
      }
    }
  }

  // Average mastery = mean of each student's mastery (students with 0 attempts = 0%)
  const skillDifficultyArray = Array.from(skillPerStudent.entries())
    .map(([skillId, data]) => {
      let sumMastery = 0
      let studentCount = 0
      for (const studentId of Array.from(studentIds)) {
        const m = data.studentMasteries.get(studentId)
        const mastery = m && m.total > 0 ? m.correct / m.total : 0
        sumMastery += mastery
        studentCount++
      }
      const totalAttempts = Array.from(data.studentMasteries.values()).reduce(
        (sum, m) => sum + m.total,
        0
      )
      const mastery = studentCount > 0 ? sumMastery / studentCount : 0
      const studentsWhoAttempted = data.studentMasteries.size
      return {
        skillId,
        skillName: data.skillName,
        mastery,
        totalAttempts,
        studentCount: studentsWhoAttempted,
      }
    })
    .sort((a, b) => a.mastery - b.mastery) // Sort by difficulty (lowest mastery first)

  // Identify students at risk
  const studentsAtRisk: Array<{
    studentId: string
    studentName: string
    completionRate: number
    averageAccuracy: number
    missingWork: boolean
  }> = []

  for (const student of students) {
    const progress = await getAllAssignmentProgress(student.id, params.classId)
    const completed = progress.filter((p) => p.status === 'completed').length
    const total = progress.length
    const completionRate = total > 0 ? completed / total : 0

    const totalAccuracy = progress.reduce((sum, p) => sum + p.averageAccuracy, 0)
    const averageAccuracy = progress.length > 0 ? totalAccuracy / progress.length : 0

    const missing = await hasMissingWork(student.id, params.classId)

    if (completionRate < 0.7 || averageAccuracy < 0.6 || missing) {
      studentsAtRisk.push({
        studentId: student.id,
        studentName: student.name,
        completionRate,
        averageAccuracy,
        missingWork: missing,
      })
    }
  }

  const allClasses = await prisma.class.findMany({
    where: { teacherId: session.id },
    select: { id: true, name: true, subject: true, period: true },
    orderBy: { name: 'asc' },
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Class Insights - {class_.name}</h1>
          <p className="mt-2 text-gray-600">
            Identify struggling students and concepts that need attention
          </p>
        </div>
        <TeacherClassSelector
          classes={allClasses}
          currentClassId={params.classId}
          currentClassName={class_.name}
          currentClassSubject={class_.subject}
          currentClassPeriod={class_.period}
          pageType="insights"
        />
      </div>

      {/* Students at Risk */}
      <div className="mb-8">
        <Card>
          <CardHeader>
            <CardTitle>Students Needing Support</CardTitle>
            <CardDescription>
              Students who may be falling behind or struggling
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {studentsAtRisk.length > 0 ? (
                studentsAtRisk.map((student) => (
                  <div
                    key={student.studentId}
                    className="flex items-center justify-between rounded-lg border p-4"
                  >
                    <div>
                      <h3 className="font-semibold">{student.studentName}</h3>
                      <div className="mt-1 flex gap-4 text-sm text-gray-600">
                        <span>
                          Completion: {Math.round(student.completionRate * 100)}%
                        </span>
                        <span>
                          Accuracy: {Math.round(student.averageAccuracy * 100)}%
                        </span>
                        {student.missingWork && (
                          <span className="font-medium text-red-600">Missing Work</span>
                        )}
                      </div>
                    </div>
                    <Link href={`/t/${params.classId}/roster/${student.studentId}`}>
                      <Button variant="outline" size="sm">
                        View Details
                      </Button>
                    </Link>
                  </div>
                ))
              ) : (
                <p className="text-gray-600">All students are performing well.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Skill Difficulty Heatmap */}
      <div>
        <Card>
          <CardHeader>
            <CardTitle>Skill Difficulty Overview</CardTitle>
            <CardDescription>
              Skills sorted by difficulty (lowest mastery at top)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {skillDifficultyArray.length > 0 ? (
                skillDifficultyArray.map((skill) => (
                  <div key={skill.skillId} className="rounded-xl border p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <div>
                        <h4 className="font-medium">{skill.skillName}</h4>
                        <p className="text-sm text-gray-600">
                          {skill.studentCount} {skill.studentCount === 1 ? 'student' : 'students'} •{' '}
                          {skill.totalAttempts} attempts
                        </p>
                      </div>
                      <div className="text-right">
                        <div className={`text-lg font-bold ${
                          skill.mastery < 0.5 ? 'text-red-600' :
                          skill.mastery < 0.7 ? 'text-yellow-600' :
                          'text-green-600'
                        }`}>
                          {Math.round(skill.mastery * 100)}%
                        </div>
                        <div className="text-xs text-gray-500">mastery</div>
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-gray-200">
                      <div
                        className={`h-2 rounded-full ${
                          skill.mastery < 0.5 ? 'bg-red-500' :
                          skill.mastery < 0.7 ? 'bg-yellow-500' :
                          'bg-green-500'
                        }`}
                        style={{ width: `${skill.mastery * 100}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-gray-600">No skill data available yet.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

