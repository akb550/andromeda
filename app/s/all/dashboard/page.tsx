import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ClassSelector } from '@/app/s/[classId]/dashboard/class-selector'
import { Calendar } from '@/components/calendar'
import { AlertCircle } from 'lucide-react'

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

  // Get focus concepts across all classes
  let focusConcepts: any[] = []
  try {
    focusConcepts = await (prisma as any).focusConcept.findMany({
      where: {
        userId: session.id,
      },
      include: {
        skill: true,
      },
      orderBy: {
        priority: 'desc',
      },
      take: 3,
    })
  } catch (error) {
    // Model might not exist yet
  }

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

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      {/* Top: Class Selector and Missing Work Notification */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <ClassSelector
          classes={allClasses}
          currentClassId="all"
          currentClassName="All Classes"
          showAllClassesOption={true}
        />
        {missingWork.length > 0 && (
          <div className="flex-shrink-0 bg-red-600 text-white px-6 py-3 rounded-lg shadow-lg border-2 border-red-700">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              <div>
                <div className="font-semibold">Missing Work</div>
                <div className="text-sm opacity-90">
                  {missingWork.length} {missingWork.length === 1 ? 'assignment' : 'assignments'} past due
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Layout */}
      <div className="space-y-6">
        {/* Main Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Main Column */}
          <div className="lg:col-span-2 space-y-6">
          {/* Up Next */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Up Next</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Class Homework */}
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
                          <div className="rounded-lg border p-3 hover:border-primary transition-colors">
                            <div className="flex items-center justify-between mb-2">
                              <div>
                                <span className="text-sm font-medium">{assignment.title}</span>
                                <span className="text-xs text-gray-500 ml-2">({assignment.className})</span>
                              </div>
                              <span className="text-xs text-gray-500">
                                {completedQuestions}/{totalQuestions}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-gray-200">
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
                <p className="text-sm text-gray-500">No assignments up next</p>
              )}

              {/* Personalized Practice */}
              {practiceSet && (
                <div>
                  <h3 className="mb-2 text-sm font-medium text-gray-700">Personalized Practice</h3>
                  <Link href={`/s/${practiceSet.classId}/study`}>
                    <div className="rounded-lg border p-3 hover:border-primary transition-colors">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-sm font-medium">
                            {practiceSet.requirementValue}{' '}
                            {practiceSet.requirementType === 'QUESTIONS' ? 'questions' : 'minutes'}
                          </span>
                          <span className="text-xs text-gray-500 ml-2">({practiceSet.className})</span>
                        </div>
                        <Button size="sm" variant="outline">
                          Start
                        </Button>
                      </div>
                    </div>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Focus Concepts */}
          {focusConcepts.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Focus Concepts</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {focusConcepts.map((concept) => (
                    <li key={concept.id} className="text-sm text-gray-700">
                      • {concept.skill.name}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Personalized Practice Section */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Personalized Practice</CardTitle>
            </CardHeader>
            <CardContent>
              {practiceSet ? (
                <div className="space-y-3">
                  <div className="text-sm text-gray-700">
                    <p className="font-medium mb-1">
                      Today's Requirement: {practiceSet.requirementValue}{' '}
                      {practiceSet.requirementType === 'QUESTIONS' ? 'questions' : 'minutes'}
                    </p>
                    <p className="text-gray-500">
                      {practiceSet.items.length} questions ready to practice ({practiceSet.className})
                    </p>
                  </div>
                  <Link href={`/s/${practiceSet.classId}/study`}>
                    <Button className="w-full">Start Practice</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-gray-500">
                    Complete assignments to generate personalized practice sets based on your mistakes.
                  </p>
                  {allClasses.length > 0 && (
                    <Link href={`/s/${allClasses[0].id}/study`}>
                      <Button variant="outline" className="w-full">View Study Page</Button>
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Teaching Assistant Access */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Teaching Assistant</CardTitle>
              </CardHeader>
              <CardContent>
                <Alert className="mb-3">
                  <AlertDescription className="text-xs">
                    Teaching Assistant will be available soon
                  </AlertDescription>
                </Alert>
                {allClasses.length > 0 && (
                  <Link href={`/s/${allClasses[0].id}/office-hours`}>
                    <Button size="sm" className="w-full" disabled>
                      Open Teaching Assistant
                    </Button>
                  </Link>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Calendar - Full Width at Bottom */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Calendar</CardTitle>
          </CardHeader>
          <CardContent>
            <Calendar events={calendarEvents} />
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

