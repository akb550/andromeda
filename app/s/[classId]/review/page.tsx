import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default async function ReviewPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Get all assignments with incorrect attempts
  const assignments = await prisma.assignment.findMany({
    where: {
      classId: params.classId,
      status: { in: ['LOCKED', 'PUBLISHED'] },
    },
    include: {
      questions: {
        include: {
          attempts: {
            where: {
              userId: session.id,
              isCorrect: false,
            },
            orderBy: {
              submittedAt: 'desc',
            },
            take: 1,
          },
        },
      },
    },
  })

  const assignmentsWithMistakes = assignments.filter(
    (a) => a.questions.some((q) => q.attempts.length > 0)
  )

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Review Mistakes</h1>
        <p className="text-gray-600">Review questions you answered incorrectly</p>
      </div>

      {assignmentsWithMistakes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600">No mistakes to review. Great job!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {assignmentsWithMistakes.map((assignment) => {
            const incorrectQuestions = assignment.questions.filter(
              (q) => q.attempts.length > 0
            )

            return (
              <Card key={assignment.id}>
                <CardHeader>
                  <CardTitle>{assignment.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="mb-4 text-sm text-gray-600">
                    {incorrectQuestions.length} question(s) with mistakes
                  </p>
                  <div className="space-y-2">
                    {incorrectQuestions.map((question) => {
                      const attempt = question.attempts[0]
                      const response = JSON.parse(attempt.response)

                      return (
                        <div key={question.id} className="rounded border p-4">
                          <div className="mb-2 font-medium">{question.prompt}</div>
                          <div className="text-sm text-red-600">
                            Your answer: {response.value}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-4">
                    <Link href={`/s/${params.classId}/assignments/${assignment.id}`}>
                      <Button variant="outline">Retry Assignment</Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </main>
  )
}

