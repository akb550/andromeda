import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/calendar'
import { getReviewStatistics } from '@/lib/spaced-repetition'
import { AlertCircle, BookOpen, Target, TrendingUp, Clock } from 'lucide-react'
import { AIAssistantButtonClient } from './ai-assistant-button-client'
import { getAssignmentCompletionRate, getPerformanceTrend, getWeakSkills, getSkillMasteryOverTime, getPracticeFrequency, getImprovementRate } from '@/lib/performance-analytics'
import { AnalyticsCarousel } from '@/components/dashboard/analytics-carousel'

export default async function StudentDashboardPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Get current class
  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
    select: {
      id: true,
      name: true,
      subject: true,
      assignments: {
        where: {
          status: { in: ['LOCKED', 'PUBLISHED'] },
        },
        select: {
          id: true,
          title: true,
          dueAt: true,
          questions: {
            select: {
              id: true,
              attempts: {
                where: { userId: session.id },
                select: {
                  userId: true,
                  isCorrect: true,
                },
              },
            },
          },
        },
        orderBy: { dueAt: 'asc' },
      },
      personalizedSets: {
        where: {
          userId: session.id,
          status: 'OPEN',
        },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          id: true,
          requirementType: true,
          requirementValue: true,
          items: {
            select: {
              id: true,
            },
          },
        },
      },
    },
  })

  if (!class_) redirect('/classes')

  // Get assignments up next (tomorrow + up to 3 soonest, or all if more than 3 due tomorrow)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const inSevenDays = new Date(today)
  inSevenDays.setDate(inSevenDays.getDate() + 7)

  const formatDueLabel = (dueAt: Date) => {
    const d = new Date(dueAt)
    d.setHours(0, 0, 0, 0)
    if (d.getTime() === today.getTime()) return 'Today'
    if (d.getTime() === tomorrow.getTime()) return 'Tomorrow'
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  }

  const Sparkline = ({ values }: { values: number[] }) => {
    const points = values.map((v, i) => {
      const x = values.length <= 1 ? 0 : (i / (values.length - 1)) * 100
      const y = 100 - Math.max(0, Math.min(1, v)) * 100
      return `${x},${y}`
    }).join(' ')

    return (
      <svg viewBox="0 0 100 100" className="h-8 w-16" preserveAspectRatio="none">
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-primary/70"
        />
      </svg>
    )
  }
  
  // Get all incomplete assignments
  const incompleteAssignments = class_.assignments.filter((a) => {
    const hasAttempts = a.questions.some((q) => q.attempts.length > 0)
    const isIncomplete = !hasAttempts || a.questions.some((q) => q.attempts.length === 0)
    return isIncomplete && a.dueAt
  })

  // Separate assignments due tomorrow and others
  const dueTomorrow = incompleteAssignments.filter((a) => {
    const dueDate = new Date(a.dueAt!)
    dueDate.setHours(0, 0, 0, 0)
    return dueDate.getTime() === tomorrow.getTime()
  })

  const otherUpcoming = incompleteAssignments
    .filter((a) => {
      const dueDate = new Date(a.dueAt!)
      dueDate.setHours(0, 0, 0, 0)
      return dueDate.getTime() !== tomorrow.getTime() && dueDate.getTime() >= today.getTime()
    })
    .sort((a, b) => {
      const dateA = new Date(a.dueAt!).getTime()
      const dateB = new Date(b.dueAt!).getTime()
      return dateA - dateB
    })

  // If more than 3 due tomorrow, show all of those. Otherwise, show tomorrow + up to 3 others
  const assignmentsDueSoon = dueTomorrow.length > 3
    ? dueTomorrow
    : [...dueTomorrow, ...otherUpcoming.slice(0, 3)]

  // Get missing work (past due incomplete assignments)
  const missingWork = incompleteAssignments.filter((a) => {
    const dueDate = new Date(a.dueAt!)
    dueDate.setHours(0, 0, 0, 0)
    return dueDate.getTime() < today.getTime()
  })

  const practiceSet = class_.personalizedSets[0]

  // Get review statistics
  let stats = { due: 0, upcoming: 0, total: 0 }
  try {
    stats = await getReviewStatistics(session.id, params.classId)
  } catch (error) {
    // Spaced repetition might not be fully set up
  }

  const [weakSkills, completion, trend, masteryOverTime, practiceFreq, improvementRate] = await Promise.all([
    getWeakSkills(session.id, params.classId),
    getAssignmentCompletionRate(session.id, params.classId),
    getPerformanceTrend(session.id, 4, params.classId),
    getSkillMasteryOverTime(session.id, params.classId),
    getPracticeFrequency(session.id, params.classId),
    getImprovementRate(session.id, 4, params.classId),
  ])
  const accuracyDelta =
    trend.length >= 2 ? trend[trend.length - 1].accuracy - trend[0].accuracy : 0

  const upcoming7Days = incompleteAssignments
    .filter((a) => {
      const dueDate = new Date(a.dueAt!)
      return dueDate.getTime() >= today.getTime() && dueDate.getTime() < inSevenDays.getTime()
    })
    .sort((a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime())


  // Prepare calendar events from assignments
  const calendarEvents = class_.assignments
    .filter((a) => a.dueAt)
    .map((a) => ({
      date: new Date(a.dueAt!),
      title: a.title,
      assignmentId: a.id,
      classId: params.classId,
    }))

  const dueCounts7 = (() => {
    const counts = Array.from({ length: 7 }, () => 0)
    for (const a of upcoming7Days) {
      if (!a.dueAt) continue
      const d = new Date(a.dueAt)
      d.setHours(0, 0, 0, 0)
      const diff = Math.floor((d.getTime() - today.getTime()) / 86400000)
      if (diff >= 0 && diff < 7) counts[diff] += 1
    }
    return counts
  })()

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/s/all/dashboard">
            <Button variant="ghost" size="sm" className="-ml-2 mb-2">
              ← Back to Overview
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold">{class_.name}</h1>
            <span className="text-sm text-gray-500">• {class_.subject}</span>
          </div>
          <p className="text-gray-600 mt-1">Your progress and upcoming work</p>
        </div>
        <div className="flex items-center gap-3">
          {missingWork.length > 0 && (
            <div className="inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-sm">
              <AlertCircle className="h-4 w-4" />
              {missingWork.length} missing
            </div>
          )}
          <Link href={`/s/${params.classId}/skills`}>
            <Button variant="outline">
              <BookOpen className="h-4 w-4 mr-2" />
              Skills
            </Button>
          </Link>
          <Link href={`/s/${params.classId}/assignments`}>
            <Button variant="outline">
              <Target className="h-4 w-4 mr-2" />
              Assignments
            </Button>
          </Link>
        </div>
      </div>

      {/* At a glance */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-card p-4">
          <div className="text-xs text-gray-500">Completion</div>
          <div className="mt-1 flex items-end justify-between">
            <div className="text-2xl font-bold">
              {completion.total > 0 ? Math.round(completion.rate * 100) : 0}%
            </div>
            <div className="text-xs text-gray-500">
              {completion.completed}/{completion.total}
            </div>
          </div>
        </div>
        <div className="rounded-xl bg-card p-4">
          <div className="text-xs text-gray-500">Accuracy (4w)</div>
          <div className="mt-1 flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold">
                {Math.round((trend[trend.length - 1]?.accuracy || 0) * 100)}%
              </div>
              <div className="text-xs text-gray-500">
                {accuracyDelta >= 0 ? '+' : ''}{Math.round(accuracyDelta * 100)}%
              </div>
            </div>
            <Sparkline values={trend.map((t) => t.accuracy)} />
          </div>
        </div>
        <div className="rounded-xl bg-card p-4">
          <div className="text-xs text-gray-500">Due soon</div>
          <div className="mt-1 text-2xl font-bold">{assignmentsDueSoon.length}</div>
          <div className="text-xs text-gray-500 mt-1">Next 1–3 days</div>
        </div>
        <div className="rounded-xl bg-card p-4">
          <div className="text-xs text-gray-500">Review now</div>
          <div className="mt-1 text-2xl font-bold">{stats.due}</div>
          <div className="text-xs text-gray-500 mt-1">Recommended</div>
        </div>
      </div>

      {/* Class-specific layout - different from overview */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column - Assignments & Practice */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Target className="h-5 w-5" />
                Assignments
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {missingWork.length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <div className="font-medium">{missingWork.length} past-due {missingWork.length === 1 ? 'assignment' : 'assignments'}</div>
                  <div className="text-xs mt-1">Complete these to stay on track</div>
                </div>
              )}

              {assignmentsDueSoon.length > 0 ? (
                <div className="space-y-3">
                  {assignmentsDueSoon.map((assignment) => {
                    const totalQuestions = assignment.questions.length
                    const completedQuestions = assignment.questions.filter((q) =>
                      q.attempts.some((a) => a.userId === session.id)
                    ).length
                    const progress = totalQuestions > 0 ? (completedQuestions / totalQuestions) * 100 : 0

                    return (
                      <Link
                        key={assignment.id}
                        href={`/s/${params.classId}/assignments/${assignment.id}`}
                      >
                        <div className="rounded-xl border p-4 hover:border-primary transition-colors">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="text-sm font-medium">{assignment.title}</div>
                              <div className="text-xs text-gray-500 mt-1">
                                {assignment.dueAt ? formatDueLabel(new Date(assignment.dueAt)) : 'No due date'}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-semibold">{completedQuestions}/{totalQuestions}</div>
                              <div className="text-xs text-gray-500">{Math.round(progress)}%</div>
                            </div>
                          </div>
                          <div className="mt-3 h-2 w-full rounded-full bg-gray-200">
                            <div
                              className="h-2 rounded-full bg-primary transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              ) : (
                <div className="text-sm text-gray-500 text-center py-4">No assignments due soon</div>
              )}
            </CardContent>
          </Card>

          {practiceSet && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Personalized Practice
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Link href={`/s/${params.classId}/study`}>
                  <div className="rounded-xl border-2 border-primary/20 bg-primary/5 p-5 hover:border-primary/40 transition-colors">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-base font-semibold">Ready to practice</div>
                        <div className="text-sm text-gray-600 mt-1">
                          {practiceSet.requirementValue} {practiceSet.requirementType === 'QUESTIONS' ? 'questions' : 'minutes'} recommended
                        </div>
                      </div>
                      <Button>Start Practice</Button>
                    </div>
                  </div>
                </Link>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column - Skills & Quick Actions */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Skills to Improve
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {weakSkills.length > 0 ? (
                weakSkills
                  .sort((a, b) => a.accuracy - b.accuracy)
                  .slice(0, 5)
                  .map((s) => (
                    <Link key={s.skillId} href={`/s/${params.classId}/skills/${s.skillId}`}>
                      <div className="rounded-lg border p-3 hover:border-primary transition-colors">
                        <div className="text-sm font-medium">{s.skillName}</div>
                        <div className="mt-1 flex items-center justify-between">
                          <div className="text-xs text-gray-500">
                            {Math.round(s.accuracy * 100)}% accuracy
                          </div>
                          <div className="text-xs text-gray-400">
                            {s.totalAttempts} attempts
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))
              ) : (
                <div className="text-sm text-gray-500 text-center py-4">
                  Great job! No weak skills identified.
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link href={`/s/${params.classId}/teaching-assistant`}>
                <Button variant="outline" className="w-full justify-start">
                  <Target className="h-4 w-4 mr-2" />
                  Ask Teaching Assistant
                </Button>
              </Link>
              <Link href={`/s/${params.classId}/skills`}>
                <Button variant="outline" className="w-full justify-start">
                  <BookOpen className="h-4 w-4 mr-2" />
                  View All Skills
                </Button>
              </Link>
              <Link href={`/s/${params.classId}/review`}>
                <Button variant="outline" className="w-full justify-start">
                  <Clock className="h-4 w-4 mr-2" />
                  Review Items
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Analytics</CardTitle>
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
                  },
                  {
                    key: 'mastery',
                    title: 'Daily Mastery',
                    subtitle: 'Last 7 days',
                    type: 'line',
                    values: masteryOverTime,
                    valueFormat: 'percent',
                  },
                  {
                    key: 'practice',
                    title: 'Practice Frequency',
                    subtitle: 'Questions per day',
                    type: 'bar',
                    values: practiceFreq,
                    valueFormat: 'count',
                  },
                  {
                    key: 'improvement',
                    title: 'Improvement Rate',
                    subtitle: 'Weekly accuracy change',
                    type: 'line',
                    values: improvementRate,
                    valueFormat: 'percent',
                  },
                ]}
              />
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Coming Up</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {upcoming7Days.length > 0 ? (
                <div className="space-y-2">
                  {upcoming7Days.slice(0, 6).map((a) => (
                    <Link key={a.id} href={`/s/${params.classId}/assignments/${a.id}`}>
                      <div className="rounded-xl border p-3 hover:border-primary transition-colors">
                        <div className="text-sm font-medium">{a.title}</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {a.dueAt ? formatDueLabel(new Date(a.dueAt)) : ''}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-gray-500">No assignments coming up</div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Calendar</CardTitle>
        </CardHeader>
        <CardContent>
          <Calendar events={calendarEvents} />
        </CardContent>
      </Card>
    </main>
  )
}
