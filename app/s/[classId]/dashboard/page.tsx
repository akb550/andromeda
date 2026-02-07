import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  getWeakSkills,
  calculateSkillPerformance,
  getPerformanceTrend,
  getSkillMasteryOverTime,
  getPracticeFrequency,
} from '@/lib/performance-analytics'
import { labelsForTrend, labelsForLast7Days } from '@/lib/analytics-chart-data'
import { Target, TrendingUp, BookOpen, User as UserIcon, Bot, BarChart3 } from 'lucide-react'
import { AIAssistantButtonClient } from './ai-assistant-button-client'
import { AnalyticsCarousel } from '@/components/dashboard/analytics-carousel-client'

export default async function StudentDashboardPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
      teacher: {
        select: { name: true },
      },
      assignments: {
        where: { status: { in: ['LOCKED', 'PUBLISHED'] } },
        select: {
          id: true,
          title: true,
          dueAt: true,
          status: true,
          questions: {
            select: {
              id: true,
              attempts: {
                where: { userId: session.id },
                select: { isCorrect: true },
              },
            },
          },
        },
        orderBy: { dueAt: 'asc' },
        take: 5,
      },
      personalizedSets: {
        where: { userId: session.id, status: 'OPEN' },
        take: 1,
        select: {
          id: true,
          requirementValue: true,
          requirementType: true,
        },
      },
    },
  })

  if (!class_) redirect('/classes')

  const [weakSkills, practiceSet, trend, masteryOverTime, practiceFreq, classSkills] =
    await Promise.all([
      getWeakSkills(session.id, params.classId),
      Promise.resolve(class_.personalizedSets[0]),
      getPerformanceTrend(session.id, 4, params.classId),
      getSkillMasteryOverTime(session.id, params.classId),
      getPracticeFrequency(session.id, params.classId),
      calculateSkillPerformance(session.id, params.classId),
    ])

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 space-y-8">
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-6">
          <AIAssistantButtonClient classId={class_.id} size="icon" className="h-12 w-12" />
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>{class_.subject}</span>
            {class_.period && (
              <>
                <span>•</span>
                <span>Period {class_.period}</span>
              </>
            )}
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{class_.name}</h1>
          <div className="flex items-center gap-2 text-muted-foreground pt-2">
            <UserIcon className="h-4 w-4" />
            <span>{class_.teacher.name}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-start">
        <Card className="md:col-span-2 lg:col-span-2 w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" />
              Assignments
            </CardTitle>
            <CardDescription>Upcoming and recent work</CardDescription>
          </CardHeader>
          <CardContent>
            {class_.assignments.length > 0 ? (
              <div className="space-y-4">
                {class_.assignments.map((assignment) => {
                  const completedCount = assignment.questions.filter(
                    (q) => q.attempts.length > 0 && q.attempts[0].isCorrect
                  ).length
                  const totalCount = assignment.questions.length
                  const progress =
                    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0
                  return (
                    <Link
                      key={assignment.id}
                      href={`/s/${params.classId}/assignments/${assignment.id}`}
                    >
                      <div className="group flex items-center justify-between rounded-lg border p-4 hover:bg-accent transition-colors">
                        <div className="space-y-1">
                          <div className="font-medium group-hover:underline">{assignment.title}</div>
                          {assignment.dueAt && (
                            <div className="text-sm text-muted-foreground">
                              Due {new Date(assignment.dueAt).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                        <div className="text-sm font-medium">{progress}%</div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No assignments found.
              </div>
            )}
            <div className="mt-4">
              <Link href={`/s/${params.classId}/assignments`}>
                <Button variant="outline" className="w-full">
                  View All Assignments
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        <div className="md:col-span-2 lg:col-span-1 lg:col-start-3 lg:row-start-1 lg:row-span-2 flex flex-col gap-6">
          <Card className="w-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Your Insight
              </CardTitle>
              <CardDescription>Performance and practice analytics for this class</CardDescription>
            </CardHeader>
            <CardContent>
              <AnalyticsCarousel
                charts={[
                  {
                    key: 'accuracy',
                    title: 'Accuracy (4w)',
                    subtitle: 'Weekly trend',
                    type: 'line',
                    values: trend.map((t) => t.accuracy),
                    valueFormat: 'percent',
                    labels: labelsForTrend(trend),
                  },
                  {
                    key: 'mastery',
                    title: 'Daily Mastery',
                    subtitle: 'Last 7 days',
                    type: 'line',
                    values: masteryOverTime,
                    valueFormat: 'percent',
                    labels: labelsForLast7Days(),
                  },
                  {
                    key: 'practice',
                    title: 'Practice Frequency',
                    subtitle: 'Questions per day',
                    type: 'bar',
                    values: practiceFreq,
                    valueFormat: 'count',
                    labels: labelsForLast7Days(),
                  },
                ]}
              />
            </CardContent>
          </Card>

          <Card className="w-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bot className="h-5 w-5" />
                Teaching Assistant
              </CardTitle>
              <CardDescription>Get help with concepts and questions</CardDescription>
            </CardHeader>
            <CardContent>
              <Link href={`/s/${params.classId}/teaching-assistant`}>
                <Button variant="outline" className="w-full justify-start">
                  Open Teaching Assistant
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="w-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Personalized Practice
              </CardTitle>
              <CardDescription>Practice tailored to your focus areas</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {practiceSet ? (
                <div className="rounded-lg bg-primary/5 p-4 border border-primary/10">
                  <div className="font-medium mb-1">Ready for you</div>
                  <div className="text-sm text-muted-foreground mb-3">
                    {practiceSet.requirementValue} {practiceSet.requirementType.toLowerCase()}{' '}
                    based on your needs
                  </div>
                  <Link href={`/s/${params.classId}/study`}>
                    <Button className="w-full">Start Practice</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Complete assignments to unlock personalized practice sets.
                  </p>
                  <Link href={`/s/${params.classId}/study`}>
                    <Button variant="outline" className="w-full">
                      Open practice menu
                    </Button>
                  </Link>
                </div>
              )}
              <div className="pt-4 border-t">
                <h4 className="text-sm font-semibold mb-3">Focus Areas</h4>
                {weakSkills.length > 0 ? (
                  <div className="space-y-2">
                    {weakSkills.slice(0, 3).map((skill) => (
                      <div
                        key={skill.skillId}
                        className="flex items-center justify-between text-sm rounded-md bg-muted/50 p-2"
                      >
                        <span className="truncate flex-1 mr-2">{skill.skillName}</span>
                        <span className="text-red-500 font-medium">
                          {Math.round(skill.accuracy * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">
                    No specific weak areas identified yet. Keep practicing!
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="md:col-span-2 lg:col-span-2 w-full min-h-[420px] flex flex-col lg:col-start-1 lg:row-start-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Class Skills
            </CardTitle>
            <CardDescription>Skills in this class with mastery, level, and trend</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col min-h-0 space-y-4">
            {classSkills.length > 0 ? (
              <div className="flex-1 overflow-y-auto space-y-3 pr-1 -mr-1 min-h-[280px]">
                {classSkills.map((skill) => (
                  <Link
                    key={skill.skillId}
                    href={`/s/${params.classId}/skills/${skill.skillId}`}
                    className="block"
                  >
                    <div className="rounded-xl border bg-card p-4 hover:shadow-md hover:border-primary/30 transition-all cursor-pointer">
                      <div className="font-semibold text-base mb-2 truncate">{skill.skillName}</div>
                      <div className="mb-2">
                        <div className="mb-1 flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Mastery</span>
                          <span
                            className={`font-bold ${
                              skill.masteryLevel === 'mastered'
                                ? 'text-green-600'
                                : skill.masteryLevel === 'proficient'
                                  ? 'text-blue-600'
                                  : skill.masteryLevel === 'developing'
                                    ? 'text-yellow-600'
                                    : 'text-red-600'
                            }`}
                          >
                            {Math.round(skill.accuracy * 100)}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-muted">
                          <div
                            className={`h-2 rounded-full ${
                              skill.masteryLevel === 'mastered'
                                ? 'bg-green-500'
                                : skill.masteryLevel === 'proficient'
                                  ? 'bg-blue-500'
                                  : skill.masteryLevel === 'developing'
                                    ? 'bg-yellow-500'
                                    : 'bg-red-500'
                            }`}
                            style={{ width: `${skill.accuracy * 100}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                        <span className="text-muted-foreground">Level:</span>
                        <span className="font-medium capitalize">
                          {skill.masteryLevel.replace('-', ' ')}
                        </span>
                        <span className="text-muted-foreground">Attempts:</span>
                        <span className="font-medium">{skill.totalAttempts}</span>
                        <span className="text-muted-foreground">Trend:</span>
                        <span
                          className={`font-medium ${
                            skill.trend === 'improving'
                              ? 'text-green-600'
                              : skill.trend === 'declining'
                                ? 'text-red-600'
                                : 'text-muted-foreground'
                          }`}
                        >
                          {skill.trend === 'improving'
                            ? '↑ Improving'
                            : skill.trend === 'declining'
                              ? '↓ Declining'
                              : '→ Stable'}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex-1 min-h-[200px] flex items-center justify-center">
                <p className="text-sm text-muted-foreground text-center">
                  No skill data yet. Complete assignments to see skills here.
                </p>
              </div>
            )}
            <div className="pt-4 border-t shrink-0">
              <Link href={`/s/${params.classId}/skills`}>
                <Button variant="outline" className="w-full justify-center">
                  Browse All Skills
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
