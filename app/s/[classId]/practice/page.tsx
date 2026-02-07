import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { PracticePlayer } from './practice-player'

export default async function PracticePage({
  params,
  searchParams,
}: {
  params: { classId: string }
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  const mode = searchParams.mode as string
  const type = searchParams.type as string
  const targetId = searchParams.targetId as string
  const count = searchParams.count as string
  const sessionId = searchParams.sessionId as string // Get sessionId from URL if resuming

  // Handle "infinite" practice mode (AI-powered) or when type is "personalized"
  if (mode === 'infinite' || type === 'personalized' || sessionId) {
    try {
      const { startInfinitePracticeSession } = await import('@/lib/ai/infinite-practice')
      
      // Determine skill IDs based on type (only if not resuming)
      // Run queries in parallel for better performance
      let skillIds: string[] | undefined
      if (!sessionId) {
        if (type === 'skill' && targetId) {
          skillIds = [targetId]
        } else if (type === 'class' && targetId) {
          // Get skills from class assignments
          const assignment = await prisma.assignment.findUnique({
            where: { id: targetId },
            include: {
              assignmentSkills: true,
            },
          })
          if (assignment) {
            skillIds = assignment.assignmentSkills.map((as) => as.skillId)
          }
        }
        // For "personalized" type, skillIds will be undefined, which will trigger
        // the function to get weak skills automatically
      }

      // Start or resume infinite practice session (with request deduplication)
      const { sessionId: activeSessionId, questions } = await startInfinitePracticeSession(
        session.id,
        params.classId,
        skillIds,
        sessionId // Pass sessionId to resume if provided
      )

      if (questions.length === 0) {
        // Try to provide more helpful error message
        const class_ = await prisma.class.findUnique({
          where: { id: params.classId },
          select: { name: true },
        })

        return (
          <main className="mx-auto max-w-3xl px-4 py-8">
            <div className="rounded-lg border bg-card p-8 text-center">
              <h1 className="mb-4 text-2xl font-bold">No Practice Questions Found</h1>
              <p className="text-gray-600 mb-4">
                We couldn't generate any questions for {class_?.name || 'this class'}. This might be because:
              </p>
              <ul className="text-left text-sm text-gray-600 mb-4 space-y-1 max-w-md mx-auto">
                <li>• No assignments have been completed yet</li>
                <li>• No skills are available for this class</li>
                <li>• There was an error generating questions</li>
              </ul>
              <p className="text-gray-600 mb-4">
                Try completing an assignment first, or contact your teacher if this issue persists.
              </p>
              <p className="text-xs text-gray-500 mt-4">
                Debug: mode={mode}, type={type}, targetId={targetId}, skillIds={skillIds?.length || 0}
              </p>
            </div>
          </main>
        )
      }

      // Construct practice set from AI-generated questions
      const practiceSet = {
        id: activeSessionId,
        items: questions.map((q, idx) => ({
          id: `ai-${activeSessionId}-${idx}`, // Stable IDs based on session
          questionPrompt: q.prompt,
          answerKey: JSON.stringify(q.answerKey),
          skill: {
            id: q.skillId,
            name: q.skillName,
          },
          choices: q.choices ? JSON.stringify(q.choices) : null,
          type: q.type,
        })),
      }

      return (
        <PracticePlayer
          practiceSet={practiceSet}
          userId={session.id}
          classId={params.classId}
          sessionId={activeSessionId}
          isInfinite={count === 'infinite'}
        />
      )
    } catch (error) {
      console.error('Error starting infinite practice:', error)
      // Log full error details for debugging
      if (error instanceof Error) {
        console.error('Error details:', {
          message: error.message,
          stack: error.stack,
          name: error.name,
        })
      }
      
      return (
        <main className="mx-auto max-w-3xl px-4 py-8">
          <div className="rounded-lg border bg-card p-8 text-center">
            <h1 className="mb-4 text-2xl font-bold">Error Starting Practice</h1>
            <p className="text-gray-600 mb-2">
              There was an error starting your practice session.
            </p>
            <p className="text-sm text-gray-500 mb-4">
              {error instanceof Error ? error.message : 'Unknown error occurred'}
            </p>
            <p className="text-gray-600">
              Please try again, or complete an assignment to generate a personalized practice set.
            </p>
          </div>
        </main>
      )
    }
  }

  const practiceSet = await prisma.personalizedSet.findFirst({
    where: {
      classId: params.classId,
      userId: session.id,
      status: 'OPEN',
    },
    include: {
      items: {
        include: {
          skill: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  if (!practiceSet) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="rounded-lg border bg-card p-8 text-center">
          <h1 className="mb-4 text-2xl font-bold">No Practice Set Available</h1>
          <p className="text-gray-600">
            Complete an assignment to generate a personalized practice set.
          </p>
        </div>
      </main>
    )
  }

  // Note: AnswerKey validation happens client-side in PracticePlayer right before checking answers
  // This ensures answerKeys are validated and fixed immediately when needed, without blocking page load

  return <PracticePlayer practiceSet={practiceSet} userId={session.id} classId={params.classId} isInfinite={false} />
}

