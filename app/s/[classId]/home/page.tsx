import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default async function StudentHomePage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Query with select to avoid issues with new columns that might not exist yet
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

  // Get today's tasks
  const assignments = class_.assignments.filter((a) => {
    const hasAttempts = a.questions.some((q) => q.attempts.length > 0)
    return !hasAttempts || a.questions.some((q) => q.attempts.length === 0)
  })

  const practiceSet = class_.personalizedSets[0]

  // Get focus concepts (top 1-3 skills student is working on)
  let focusConcepts: any[] = []
  try {
    focusConcepts = await (prisma as any).focusConcept.findMany({
      where: {
        userId: session.id,
        classId: params.classId,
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
    console.error('Error fetching focus concepts:', error)
    // Model might not exist yet, continue without focus concepts
  }

  // Get teacher messages
  let teacherMessages: any[] = []
  try {
    teacherMessages = await (prisma as any).teacherMessage.findMany({
      where: {
        classId: params.classId,
      },
      include: {
        teacher: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 3,
    })
  } catch (error) {
    console.error('Error fetching teacher messages:', error)
    // Model might not exist yet, continue without messages
  }

  // Filter assignments by due date
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const upcomingAssignments = assignments.filter(
    (a) => !a.dueAt || new Date(a.dueAt) >= today
  )

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Home</h1>
        <p className="text-gray-600">{class_.name} • {class_.subject}</p>
      </div>

      <div className="space-y-8">
        {/* Today's Tasks */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Today's Tasks</h2>
          
          {/* Class Homework (Layer 1) */}
          <div className="mb-6">
            <h3 className="mb-3 text-lg font-medium text-gray-700">Class Homework</h3>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {upcomingAssignments.map((assignment) => {
                const totalQuestions = assignment.questions.length
                const completedQuestions = assignment.questions.filter((q) =>
                  q.attempts.some((a) => a.userId === session.id)
                ).length

                return (
                  <Card key={assignment.id}>
                    <CardHeader>
                      <CardTitle className="text-lg">{assignment.title}</CardTitle>
                      <CardDescription>
                        {assignment.dueAt
                          ? `Due: ${new Date(assignment.dueAt).toLocaleDateString()}`
                          : 'No due date'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="mb-4">
                        <div className="mb-2 flex justify-between text-sm">
                          <span>Progress</span>
                          <span>
                            {completedQuestions} / {totalQuestions}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-gray-200">
                          <div
                            className="h-2 rounded-full bg-primary transition-all"
                            style={{
                              width: `${totalQuestions > 0 ? (completedQuestions / totalQuestions) * 100 : 0}%`,
                            }}
                          />
                        </div>
                      </div>
                      <Link href={`/s/${params.classId}/assignments/${assignment.id}`}>
                        <Button className="w-full">
                          Continue
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>

          {/* Personalized Practice (Layer 2) */}
          <div className="mb-6">
            <h3 className="mb-3 text-lg font-medium text-gray-700">Personalized Practice</h3>
            {practiceSet ? (
              <Card>
                <CardHeader>
                  <CardTitle>Personalized Practice</CardTitle>
                  <CardDescription>
                    {practiceSet.requirementType === 'QUESTIONS'
                      ? `${practiceSet.requirementValue} questions`
                      : `${practiceSet.requirementValue} minutes`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mb-4">
                    <p className="text-sm text-gray-600">
                      {practiceSet.items.length} questions to complete
                    </p>
                  </div>
                  <Link href={`/s/${params.classId}/practice`}>
                    <Button className="w-full">Start</Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-8 text-center">
                  <p className="text-gray-600">No personalized practice available at this time.</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Focus Concepts */}
        {focusConcepts.length > 0 && (
          <div>
            <h2 className="mb-4 text-xl font-semibold">Focus Concepts</h2>
            <Card>
              <CardContent className="pt-6">
                <p className="mb-2 text-sm font-medium text-gray-700">
                  You're working on:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-gray-600">
                  {focusConcepts.map((concept) => (
                    <li key={concept.id}>{concept.skill.name}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Teacher Messages */}
        {teacherMessages.length > 0 && (
          <div>
            <h2 className="mb-4 text-xl font-semibold">Teacher Messages</h2>
            <div className="space-y-3">
              {teacherMessages.map((message) => (
                <Card key={message.id}>
                  <CardContent className="pt-6">
                    <div className="mb-2 text-sm font-medium text-gray-700">
                      {message.teacher.name}
                    </div>
                    <p className="text-sm text-gray-600">{message.content}</p>
                    <div className="mt-2 text-xs text-gray-500">
                      {new Date(message.createdAt).toLocaleDateString()}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

