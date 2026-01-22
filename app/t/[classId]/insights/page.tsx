import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { calculateSkillPerformance, getWeakSkills } from '@/lib/performance-analytics'
import { getAllAssignmentProgress, hasMissingWork } from '@/lib/assignment-utils'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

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

  // Calculate skill difficulty for the class
  const skillDifficulty = new Map<
    string,
    { skillName: string; totalAttempts: number; correctAttempts: number; students: Set<string> }
  >()

  for (const assignment of class_.assignments) {
    for (const question of assignment.questions) {
      const skillId = question.skillId
      const skillName = question.skill?.name || 'Unknown'

      if (!skillDifficulty.has(skillId)) {
        skillDifficulty.set(skillId, {
          skillName,
          totalAttempts: 0,
          correctAttempts: 0,
          students: new Set(),
        })
      }

      const skill = skillDifficulty.get(skillId)!
      for (const attempt of question.attempts) {
        skill.totalAttempts++
        if (attempt.isCorrect) {
          skill.correctAttempts++
        }
        skill.students.add(attempt.userId)
      }
    }
  }

  // Convert to array and calculate mastery
  const skillDifficultyArray = Array.from(skillDifficulty.entries())
    .map(([skillId, data]) => ({
      skillId,
      skillName: data.skillName,
      mastery: data.totalAttempts > 0 ? data.correctAttempts / data.totalAttempts : 0,
      totalAttempts: data.totalAttempts,
      studentCount: data.students.size,
    }))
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

  // Get intervention recommendations
  const interventionRecommendations: Array<{
    skillId: string
    skillName: string
    studentCount: number
    mastery: number
    priority: 'high' | 'medium' | 'low'
  }> = skillDifficultyArray
    .filter((s) => s.mastery < 0.7 && s.totalAttempts > 0)
    .slice(0, 10)
    .map((s) => ({
      skillId: s.skillId,
      skillName: s.skillName,
      studentCount: s.studentCount,
      mastery: s.mastery,
      priority: s.mastery < 0.5 ? 'high' : s.mastery < 0.6 ? 'medium' : 'low',
    }))

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Class Insights - {class_.name}</h1>
        <p className="mt-2 text-gray-600">
          Identify struggling students and concepts that need attention
        </p>
      </div>

      {/* Intervention Recommendations */}
      <div className="mb-8">
        <Card>
          <CardHeader>
            <CardTitle>Intervention Recommendations</CardTitle>
            <CardDescription>
              Skills where short interventions will have the greatest impact
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {interventionRecommendations.length > 0 ? (
                interventionRecommendations.map((rec) => (
                  <div
                    key={rec.skillId}
                    className="rounded-lg border p-4"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">{rec.skillName}</h3>
                        <p className="text-sm text-gray-600">
                          {rec.studentCount} {rec.studentCount === 1 ? 'student' : 'students'} struggling
                        </p>
                      </div>
                      <div className="text-right">
                        <div
                          className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${
                            rec.priority === 'high'
                              ? 'bg-red-100 text-red-800'
                              : rec.priority === 'medium'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {rec.priority === 'high' ? 'High Priority' :
                           rec.priority === 'medium' ? 'Medium Priority' :
                           'Low Priority'}
                        </div>
                        <div className="mt-1 text-sm text-gray-600">
                          {Math.round(rec.mastery * 100)}% mastery
                        </div>
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-gray-200">
                      <div
                        className={`h-2 rounded-full ${
                          rec.mastery < 0.5 ? 'bg-red-500' :
                          rec.mastery < 0.6 ? 'bg-yellow-500' :
                          'bg-blue-500'
                        }`}
                        style={{ width: `${rec.mastery * 100}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-gray-600">No immediate interventions needed. Class is performing well.</p>
              )}
            </div>
          </CardContent>
        </Card>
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
                    <Link href={`/t/${params.classId}/roster`}>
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

