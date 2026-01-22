import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

export default async function AllClassesTeachingAssistantPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  // Get first class for redirect
  const firstClass = await prisma.class.findFirst({
    where: {
      memberships: {
        some: { userId: session.id },
      },
    },
    select: { id: true },
  })

  if (firstClass) {
    redirect(`/s/${firstClass.id}/teaching-assistant`)
  }

  redirect('/classes')
}

