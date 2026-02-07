import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { StudentLayoutClient } from '@/components/student-layout-client'

export default async function AllClassesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getSession()
  if (!session || session.role !== 'STUDENT') redirect('/login')

  return <StudentLayoutClient classId="all">{children}</StudentLayoutClient>
}

