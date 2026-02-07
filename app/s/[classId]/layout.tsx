import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { Nav } from '@/components/nav'
import { ResponsiveSidebarLayout } from '@/components/responsive-sidebar-layout'

export default async function StudentLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Skip membership check for "all classes" view
  if (params.classId !== 'all') {
    // Verify student is member of class
    const membership = await prisma.classMembership.findUnique({
      where: {
        classId_userId: {
          classId: params.classId,
          userId: session.id,
        },
      },
    })

    if (!membership) {
      redirect('/classes')
    }
  }

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      <Nav user={session} currentClassId={params.classId} />
      <div className="flex flex-1 overflow-hidden min-h-0">
        <ResponsiveSidebarLayout classId={params.classId} role="STUDENT" mainClassName="bg-background">
          {children}
        </ResponsiveSidebarLayout>
      </div>
    </div>
  )
}

