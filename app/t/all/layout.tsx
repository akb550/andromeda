import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { Nav } from '@/components/nav'
import { TeacherLayoutClient } from '@/components/teacher-layout-client'

export default async function TeacherAllClassesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      <Nav user={session} currentClassId="all" classStatus="Stable" />
      <TeacherLayoutClient classId="all">
        {children}
      </TeacherLayoutClient>
    </div>
  )
}
