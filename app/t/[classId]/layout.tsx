import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { Nav } from '@/components/nav'
import { TeacherLayoutClient } from '@/components/teacher-layout-client'

export default async function TeacherLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  // Verify teacher is member of class
  const membership = await prisma.classMembership.findUnique({
    where: {
      classId_userId: {
        classId: params.classId,
        userId: session.id,
      },
    },
  })

  if (!membership || membership.roleInClass !== 'TEACHER') {
    redirect('/classes')
  }

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      <Nav user={session} currentClassId={params.classId} classStatus="Stable" />
      <TeacherLayoutClient classId={params.classId}>
        {children}
      </TeacherLayoutClient>
    </div>
  )
}

