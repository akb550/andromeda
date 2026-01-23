import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { ReviewDashboard } from './review-dashboard'

export default async function ReviewPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Get all user's classes for selector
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

  if (params.classId === 'all') {
    return (
      <ReviewDashboard 
        classId="all"
        classes={allClasses}
        currentClassName="All Classes"
      />
    )
  }

  // Single class view
  const class_ = allClasses.find((c) => c.id === params.classId)
  if (!class_) redirect('/s/all/review')

  return (
    <ReviewDashboard 
      classId={params.classId}
      classes={allClasses}
      currentClassName={class_.name}
    />
  )
}
