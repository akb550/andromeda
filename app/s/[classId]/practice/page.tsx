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

  // Handle "infinite" practice mode (custom generated)
  if (mode === 'infinite') {
    // Determine the question count (default to 10 if infinite or invalid, though infinite logic will be handled in generation)
    // For now, if "infinite" is selected, we might generate a batch (e.g., 5 or 10) and then fetch more on the client side.
    // Or, we generate the requested fixed amount.
    const questionCount = count === 'infinite' ? 10 : parseInt(count || '10', 10)
    
    // In the future: call AI service to generate questions based on type and targetId
    // For now: Fetch existing questions from the database that match the criteria to simulate generation
    
    let whereClause: any = {
        // basic filtering to find "random" questions
    }

    if (type === 'skill' && targetId) {
        whereClause.skillId = targetId
    } else if (type === 'class' && targetId) {
        whereClause.assignment = { classId: targetId }
    } else {
         // personalized (weaknesses) or default - fetch from class context
         whereClause.assignment = { classId: params.classId }
         // potentially filter by mastery level if we had that logic ready
    }

    const randomQuestions = await prisma.question.findMany({
        where: whereClause,
        take: questionCount,
        include: {
            skill: true
        },
        // Prisma doesn't support random ordering natively easily without raw SQL,
        // so we'll just take recent ones for this mock implementation
        orderBy: { createdAt: 'desc' } 
    })
    
    // Construct a "virtual" practice set from these questions
    const mockPracticeSet = {
        id: 'infinite-session', // dummy ID
        items: randomQuestions.map(q => ({
            id: q.id,
            questionPrompt: q.prompt,
            answerKey: q.answerKey, // Assuming this is stored in a format the player understands
            skill: {
                id: q.skill.id,
                name: q.skill.name
            },
            choices: q.choices,
            type: q.type
        }))
    }

    if (mockPracticeSet.items.length === 0) {
        return (
            <main className="mx-auto max-w-3xl px-4 py-8">
              <div className="rounded-lg border bg-card p-8 text-center">
                <h1 className="mb-4 text-2xl font-bold">No Practice Questions Found</h1>
                <p className="text-gray-600">
                  We couldn't find any questions matching your criteria to practice with.
                </p>
              </div>
            </main>
          )
    }

    return (
        <PracticePlayer 
            practiceSet={mockPracticeSet} 
            userId={session.id} 
            classId={params.classId} 
            isInfinite={count === 'infinite'}
        />
    )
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

  return <PracticePlayer practiceSet={practiceSet} userId={session.id} classId={params.classId} isInfinite={false} />
}

