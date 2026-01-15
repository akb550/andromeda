import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { HomeworkPlayer } from './homework-player'

export default async function AssignmentPage({
  params,
}: {
  params: { classId: string; assignmentId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  const assignmentRaw = await prisma.assignment.findUnique({
    where: { id: params.assignmentId },
    include: {
      questions: {
        include: {
          attempts: {
            where: { userId: session.id },
            orderBy: { submittedAt: 'desc' },
          },
          skill: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  })

  if (!assignmentRaw) {
    redirect(`/s/${params.classId}/assignments`)
  }

  // Type assertion needed because Prisma types may not include new fields until migration
  const assignment = {
    ...assignmentRaw,
    feedbackPolicy: (assignmentRaw as any).feedbackPolicy || 'PRACTICE',
  } as any

  if (assignment.classId !== params.classId) {
    redirect(`/s/${params.classId}/assignments`)
  }

  if (assignment.status === 'DRAFT') {
    redirect(`/s/${params.classId}/assignments`)
  }

  // Check if student has any active attempts (not all questions completed)
  const hasActiveAttempts = assignment.questions.some((q: { attempts: Array<{ userId: string; isCorrect: boolean }> }) => {
    const userAttempts = q.attempts.filter((a: { userId: string }) => a.userId === session.id)
    return userAttempts.length === 0 || !userAttempts[0]?.isCorrect
  })

  return (
    <HomeworkPlayer
      assignment={assignment}
      userId={session.id}
      classId={params.classId}
      hasActiveAttempts={hasActiveAttempts}
    />
  )
}

