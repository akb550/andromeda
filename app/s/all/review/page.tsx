import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { getReviewRetentionScore } from '@/lib/spaced-repetition'
import { ReviewDashboard } from '@/app/s/[classId]/review/review-dashboard'

export default async function AllClassesReviewPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const allClasses = await prisma.class.findMany({
    where: {
      memberships: {
        some: { userId: session.id },
      },
    },
    select: { id: true, name: true, subject: true, period: true },
    orderBy: { name: 'asc' },
  })

  if (allClasses.length === 0) redirect('/classes')

  const retentionScore = await getReviewRetentionScore(session.id)

  return (
    <ReviewDashboard
      classId="all"
      classes={allClasses}
      currentClassName="All Classes"
      retentionScore={retentionScore}
    />
  )
}
