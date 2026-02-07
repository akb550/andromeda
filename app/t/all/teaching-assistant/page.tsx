import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

export default async function TeacherAllTeachingAssistantPage() {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  const firstClass = await prisma.class.findFirst({
    where: { teacherId: session.id },
    orderBy: { name: 'asc' },
  })

  if (firstClass) {
    redirect(`/t/${firstClass.id}/teaching-assistant`)
  }

  redirect('/t/all/dashboard')
}
