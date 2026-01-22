import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { calculateSkillPerformance, getPerformanceTrend } from '@/lib/performance-analytics'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ClassSelector } from '../dashboard/class-selector'
import { prisma } from '@/lib/db'

export default async function SkillsPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Handle "all classes" view
  if (params.classId === 'all') {
    const allClasses = await prisma.class.findMany({
      where: {
        memberships: {
          some: { userId: session.id },
        },
      },
      select: { id: true, name: true, subject: true },
    })

    if (allClasses.length === 0) redirect('/classes')

    const performance = await calculateSkillPerformance(session.id)
    const trends = await Promise.all(
      performance.slice(0, 10).map((p) => getPerformanceTrend(session.id, 4, undefined, p.skillId))
    )

    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-3xl font-bold">Skill Mastery - All Classes</h1>
          <ClassSelector
            currentClassId="all"
            currentClassName="All Classes"
            classes={allClasses}
            showAllClassesOption={true}
            pageType="skills"
          />
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {performance.map((skill) => {
            const trend = trends.find((t) => t.length > 0 && skill.skillId)
            const recentTrend = trend && trend.length >= 2 
              ? trend[trend.length - 1].accuracy - trend[0].accuracy 
              : 0

            return (
              <Card key={skill.skillId} className="cursor-pointer hover:shadow-md transition-shadow">
                <Link href={`/s/${params.classId}/skills/${skill.skillId}`}>
                  <CardHeader>
                    <CardTitle className="text-lg">{skill.skillName}</CardTitle>
                  </CardHeader>
                <CardContent>
                  <div className="mb-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-sm text-gray-600">Mastery</span>
                      <span className={`text-lg font-bold ${
                        skill.masteryLevel === 'mastered' ? 'text-green-600' :
                        skill.masteryLevel === 'proficient' ? 'text-blue-600' :
                        skill.masteryLevel === 'developing' ? 'text-yellow-600' :
                        'text-red-600'
                      }`}>
                        {Math.round(skill.accuracy * 100)}%
                      </span>
                    </div>
                    <div className="h-4 w-full rounded-full bg-gray-200">
                      <div
                        className={`h-4 rounded-full ${
                          skill.masteryLevel === 'mastered' ? 'bg-green-500' :
                          skill.masteryLevel === 'proficient' ? 'bg-blue-500' :
                          skill.masteryLevel === 'developing' ? 'bg-yellow-500' :
                          'bg-red-500'
                        }`}
                        style={{ width: `${skill.accuracy * 100}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Level:</span>
                      <span className="font-medium capitalize">{skill.masteryLevel.replace('-', ' ')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Attempts:</span>
                      <span className="font-medium">{skill.totalAttempts}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Trend:</span>
                      <span className={`font-medium ${
                        skill.trend === 'improving' ? 'text-green-600' :
                        skill.trend === 'declining' ? 'text-red-600' :
                        'text-gray-600'
                      }`}>
                        {skill.trend === 'improving' ? '↑ Improving' :
                         skill.trend === 'declining' ? '↓ Declining' :
                         '→ Stable'}
                      </span>
                    </div>
                    {recentTrend !== 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Last 4 weeks:</span>
                        <span className={`font-medium ${recentTrend > 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {recentTrend > 0 ? '+' : ''}{Math.round(recentTrend * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
                </Link>
              </Card>
            )
          })}
        </div>

        {performance.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-gray-600">No skill data available yet. Complete assignments to track your progress.</p>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  // Single class view
  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
    select: { id: true, name: true, subject: true },
  })

  if (!class_) redirect('/classes')

  const allClasses = await prisma.class.findMany({
    where: {
      memberships: {
        some: { userId: session.id },
      },
    },
    select: { id: true, name: true, subject: true },
  })

  const performance = await calculateSkillPerformance(session.id, params.classId)
  const trends = await Promise.all(
    performance.slice(0, 10).map((p) => getPerformanceTrend(session.id, 4, params.classId, p.skillId))
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold">Skill Mastery - {class_.name}</h1>
        <ClassSelector
          currentClassId={params.classId}
          currentClassName={class_.name}
          classes={allClasses}
          showAllClassesOption={true}
          pageType="skills"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {performance.map((skill) => {
          const trend = trends.find((t) => t.length > 0)
          const recentTrend = trend && trend.length >= 2 
            ? trend[trend.length - 1].accuracy - trend[0].accuracy 
            : 0

          return (
            <Link key={skill.skillId} href={`/s/${params.classId}/skills/${skill.skillId}`}>
            <Card className="cursor-pointer hover:shadow-md transition-shadow">
              <CardHeader>
                <CardTitle className="text-lg">{skill.skillName}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm text-gray-600">Mastery</span>
                    <span className={`text-lg font-bold ${
                      skill.masteryLevel === 'mastered' ? 'text-green-600' :
                      skill.masteryLevel === 'proficient' ? 'text-blue-600' :
                      skill.masteryLevel === 'developing' ? 'text-yellow-600' :
                      'text-red-600'
                    }`}>
                      {Math.round(skill.accuracy * 100)}%
                    </span>
                  </div>
                  <div className="h-4 w-full rounded-full bg-gray-200">
                    <div
                      className={`h-4 rounded-full ${
                        skill.masteryLevel === 'mastered' ? 'bg-green-500' :
                        skill.masteryLevel === 'proficient' ? 'bg-blue-500' :
                        skill.masteryLevel === 'developing' ? 'bg-yellow-500' :
                        'bg-red-500'
                      }`}
                      style={{ width: `${skill.accuracy * 100}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Level:</span>
                    <span className="font-medium capitalize">{skill.masteryLevel.replace('-', ' ')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Attempts:</span>
                    <span className="font-medium">{skill.totalAttempts}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Trend:</span>
                    <span className={`font-medium ${
                      skill.trend === 'improving' ? 'text-green-600' :
                      skill.trend === 'declining' ? 'text-red-600' :
                      'text-gray-600'
                    }`}>
                      {skill.trend === 'improving' ? '↑ Improving' :
                       skill.trend === 'declining' ? '↓ Declining' :
                       '→ Stable'}
                    </span>
                  </div>
                  {recentTrend !== 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Last 4 weeks:</span>
                      <span className={`font-medium ${recentTrend > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {recentTrend > 0 ? '+' : ''}{Math.round(recentTrend * 100)}%
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
            </Link>
          )
        })}
      </div>

      {performance.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600">No skill data available yet. Complete assignments to track your progress.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

