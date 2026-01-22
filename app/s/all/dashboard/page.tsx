import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/calendar'
import { AlertCircle } from 'lucide-react'
import { AIAssistantButtonClient } from '@/app/s/[classId]/dashboard/ai-assistant-button-client'
import { getReviewStatistics } from '@/lib/spaced-repetition'
import { getAssignmentCompletionRate, getPerformanceTrend, getWeakSkills, getSkillMasteryOverTime, getPracticeFrequency, getImprovementRate } from '@/lib/performance-analytics'
import { AnalyticsCarousel } from '@/components/dashboard/analytics-carousel'

export default async function AllClassesDashboardPage() {
  const session = await getSession()
  if (!session || session.role !== 'STUDENT') redirect('/login')

  // Get all user's classes
  const allClasses = await prisma.class.findMany({
    where: {
      memberships: {
        some: {
          userId: session.id,
        },
      },
    },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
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
    orderBy: { name: 'asc' },
  })

  // Aggregate data across all classes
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

  // Collect all incomplete assignments from all classes
  const allIncompleteAssignments = allClasses.flatMap((cls) =>
    cls.assignments
      .filter((a) => {
        const hasAttempts = a.questions.some((q) => q.attempts.length > 0)
        const isIncomplete = !hasAttempts || a.questions.some((q) => q.attempts.length === 0)
        return isIncomplete && a.dueAt
      })
      .map((a) => ({ ...a, classId: cls.id, className: cls.name }))
  )

  // Separate assignments due tomorrow and others
  const dueTomorrow = allIncompleteAssignments.filter((a) => {
    const dueDate = new Date(a.dueAt!)
    dueDate.setHours(0, 0, 0, 0)
    return dueDate.getTime() === tomorrow.getTime()
  })

  const otherUpcoming = allIncompleteAssignments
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

  // Get missing work (past due incomplete assignments) across all classes
  const missingWork = allIncompleteAssignments.filter((a) => {
    const dueDate = new Date(a.dueAt!)
    dueDate.setHours(0, 0, 0, 0)
    return dueDate.getTime() < today.getTime()
  })

  // Get the most urgent practice set
  const practiceSets = allClasses
    .filter((cls) => cls.personalizedSets.length > 0)
    .map((cls) => ({ ...cls.personalizedSets[0], classId: cls.id, className: cls.name }))
  const practiceSet = practiceSets[0]

  let stats = { due: 0, upcoming: 0, total: 0 }
  try {
    stats = await getReviewStatistics(session.id)
  } catch (error) {
    // Spaced repetition might not be fully set up
  }

  const [weakSkillsAll, completionAll, trendAll, masteryOverTime, practiceFreq, improvementRate] = await Promise.all([
    getWeakSkills(session.id),
    getAssignmentCompletionRate(session.id),
    getPerformanceTrend(session.id, 4),
    getSkillMasteryOverTime(session.id),
    getPracticeFrequency(session.id),
    getImprovementRate(session.id, 4),
  ])

  const accuracyDeltaAll =
    trendAll.length >= 2 ? trendAll[trendAll.length - 1].accuracy - trendAll[0].accuracy : 0

  const classSummaries = await Promise.all(allClasses.map(async (cls) => {
    const upcoming = cls.assignments
      .filter((a) => a.dueAt && new Date(a.dueAt).getTime() >= today.getTime())
      .sort((a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime())

    const incomplete = cls.assignments.filter((a) => {
      const hasAttempts = a.questions.some((q) => q.attempts.length > 0)
      const isIncomplete = !hasAttempts || a.questions.some((q) => q.attempts.length === 0)
      return isIncomplete && a.dueAt
    })
    const missingCount = incomplete.filter((a) => {
      const dueDate = new Date(a.dueAt!)
      dueDate.setHours(0, 0, 0, 0)
      return dueDate.getTime() < today.getTime()
    }).length

    const weak = await getWeakSkills(session.id, cls.id)
    const topWeak = weak
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 1)[0]

    return {
      id: cls.id,
      name: cls.name,
      subject: cls.subject,
      period: cls.period,
      nextAssignment: upcoming[0],
      practiceSet: cls.personalizedSets[0],
      missingCount,
      topWeak,
    }
  }))

  const upcoming7Days = allIncompleteAssignments
    .filter((a) => {
      const dueDate = new Date(a.dueAt!)
      return dueDate.getTime() >= today.getTime() && dueDate.getTime() < inSevenDays.getTime()
    })
    .sort((a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime())


  // Prepare calendar events from all assignments
  const calendarEvents = allClasses
    .flatMap((cls) =>
      cls.assignments
        .filter((a) => a.dueAt)
        .map((a) => ({
          date: new Date(a.dueAt!),
          title: a.title,
          assignmentId: a.id,
          classId: cls.id,
        }))
    )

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
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-gray-600">A quick plan across all classes</p>
        </div>
        {missingWork.length > 0 && (
          <div className="inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-sm">
            <AlertCircle className="h-4 w-4" />
            {missingWork.length} missing
          </div>
        )}
      </div>

      {/* At a glance */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-card p-4">
          <div className="text-xs text-gray-500">Completion</div>
          <div className="mt-1 flex items-end justify-between">
            <div className="text-2xl font-bold">
              {completionAll.total > 0 ? Math.round(completionAll.rate * 100) : 0}%
            </div>
            <div className="text-xs text-gray-500">
              {completionAll.completed}/{completionAll.total}
            </div>
          </div>
        </div>
        <div className="rounded-xl bg-card p-4">
          <div className="text-xs text-gray-500">Accuracy (4w)</div>
          <div className="mt-1 flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold">
                {Math.round((trendAll[trendAll.length - 1]?.accuracy || 0) * 100)}%
              </div>
              <div className="text-xs text-gray-500">
                {accuracyDeltaAll >= 0 ? '+' : ''}{Math.round(accuracyDeltaAll * 100)}%
              </div>
            </div>
            <Sparkline values={trendAll.map((t) => t.accuracy)} />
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

      {/* Classes strip */}
      <div className="rounded-xl bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-medium">Classes</div>
          <div className="text-xs text-gray-500">Select a class for details</div>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {classSummaries.map((cls) => (
            <Link key={cls.id} href={`/s/${cls.id}/dashboard`} className="min-w-[260px]">
              <div className="rounded-xl border p-4 hover:border-primary transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium">{cls.name}</div>
                    <div className="text-xs text-gray-500">
                      {cls.subject}
                    </div>
                  </div>
                  {cls.missingCount > 0 && (
                    <div className="rounded-full bg-red-600/10 px-2 py-1 text-xs font-medium text-red-700">
                      {cls.missingCount} missing
                    </div>
                  )}
                </div>
                <div className="mt-3 space-y-1 text-xs text-gray-500">
                  {cls.nextAssignment ? (
                    <div>
                      Next: {cls.nextAssignment.title}
                      {cls.nextAssignment.dueAt && (
                        <span className="ml-1">• {formatDueLabel(new Date(cls.nextAssignment.dueAt))}</span>
                      )}
                    </div>
                  ) : (
                    <div>No upcoming assignments</div>
                  )}
                  {cls.practiceSet ? (
                    <div>
                      Practice: {cls.practiceSet.requirementValue}{' '}
                      {cls.practiceSet.requirementType === 'QUESTIONS' ? 'Q' : 'min'}
                    </div>
                  ) : (
                    <div>Practice: none</div>
                  )}
                  {cls.topWeak ? (
                    <div>
                      Weak: {cls.topWeak.skillName} • {Math.round(cls.topWeak.accuracy * 100)}%
                    </div>
                  ) : (
                    <div>Weak: —</div>
                  )}
                </div>
              </div>
            </Link>
          ))}
          <Link href="/classes" className="min-w-[260px]">
            <div className="rounded-xl border-dashed border p-4 hover:border-primary transition-colors h-full flex flex-col justify-center">
              <div className="text-sm font-medium">Join a class</div>
              <div className="text-xs text-gray-500 mt-1">Enter a code or accept an invite</div>
            </div>
          </Link>
        </div>
      </div>

      {/* Main grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Primary */}
        <div className="lg:col-span-7 space-y-6">
          <Card className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Do This Next</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {missingWork.length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  You have {missingWork.length} past-due {missingWork.length === 1 ? 'assignment' : 'assignments'}.
                </div>
              )}

              {practiceSet ? (
                <Link href={`/s/${practiceSet.classId}/study`}>
                  <div className="rounded-xl border p-4 hover:border-primary transition-colors">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium">Personalized Practice</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {practiceSet.requirementValue}{' '}
                          {practiceSet.requirementType === 'QUESTIONS' ? 'questions' : 'minutes'} • {practiceSet.className}
                        </div>
                      </div>
                      <Button size="sm">Start</Button>
                    </div>
                  </div>
                </Link>
              ) : (
                <div className="rounded-xl border p-4">
                  <div className="text-sm font-medium">Personalized Practice</div>
                  <div className="text-sm text-gray-500 mt-1">
                    Complete assignments to unlock personalized practice.
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-medium">Assignments</div>
                  <Link href="/s/all/skills" className="text-xs text-gray-500 hover:text-gray-700">Skills</Link>
                </div>
                {assignmentsDueSoon.length > 0 ? (
                  <div className="space-y-2">
                    {assignmentsDueSoon.map((assignment: any) => {
                      const totalQuestions = assignment.questions.length
                      const completedQuestions = assignment.questions.filter((q: any) =>
                        q.attempts.some((a: any) => a.userId === session.id)
                      ).length

                      return (
                        <Link
                          key={`${assignment.classId}-${assignment.id}`}
                          href={`/s/${assignment.classId}/assignments/${assignment.id}`}
                        >
                          <div className="rounded-xl border p-4 hover:border-primary transition-colors">
                            <div className="flex items-start justify-between gap-4">
                              <div>
                                <div className="text-sm font-medium">{assignment.title}</div>
                                <div className="text-xs text-gray-500 mt-1">
                                  {assignment.className} • {assignment.dueAt ? formatDueLabel(new Date(assignment.dueAt)) : ''}
                                </div>
                              </div>
                              <div className="text-xs text-gray-500">
                                {completedQuestions}/{totalQuestions}
                              </div>
                            </div>
                            <div className="mt-3 h-1.5 w-full rounded-full bg-gray-200">
                              <div
                                className="h-1.5 rounded-full bg-primary transition-all"
                                style={{
                                  width: `${totalQuestions > 0 ? (completedQuestions / totalQuestions) * 100 : 0}%`,
                                }}
                              />
                            </div>
                          </div>
                        </Link>
                      )
                    })}
                  </div>
                ) : (
                  <div className="text-sm text-gray-500">No assignments due soon</div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Secondary */}
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Where to Focus</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {weakSkillsAll.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {weakSkillsAll
                    .sort((a, b) => a.accuracy - b.accuracy)
                    .slice(0, 6)
                    .map((s) => (
                      <div key={s.skillId} className="rounded-xl border p-3">
                        <div className="text-sm font-medium">{s.skillName}</div>
                        <div className="mt-1 text-xs text-gray-500">
                          {Math.round(s.accuracy * 100)}% • {s.totalAttempts} attempts
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="text-sm text-gray-500">
                  No weak-skill data yet — do some practice and this will populate.
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Teaching Assistant</CardTitle>
            </CardHeader>
            <CardContent>
              {allClasses.length > 0 && (
                <AIAssistantButtonClient classId={allClasses[0].id} />
              )}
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
                    values: trendAll.map((t) => t.accuracy),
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
                  {upcoming7Days.slice(0, 6).map((a: any) => (
                    <Link key={`${a.classId}-${a.id}`} href={`/s/${a.classId}/assignments/${a.id}`}>
                      <div className="rounded-xl border p-3 hover:border-primary transition-colors">
                        <div className="text-sm font-medium">{a.title}</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {a.className} • {a.dueAt ? formatDueLabel(new Date(a.dueAt)) : ''}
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

