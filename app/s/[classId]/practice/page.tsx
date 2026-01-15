import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { PracticePlayer } from './practice-player'

export default async function PracticePage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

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
        <div className="rounded-lg border bg-white p-8 text-center">
          <h1 className="mb-4 text-2xl font-bold">No Practice Set Available</h1>
          <p className="text-gray-600">
            Complete an assignment to generate a personalized practice set.
          </p>
        </div>
      </main>
    )
  }

  return <PracticePlayer practiceSet={practiceSet} userId={session.id} classId={params.classId} />
}

