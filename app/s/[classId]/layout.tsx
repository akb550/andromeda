import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { Nav } from '@/components/nav'
import { SidebarNav } from '@/components/sidebar-nav'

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
        <SidebarNav classId={params.classId} role="STUDENT" />
        <main className="flex-1 overflow-y-auto bg-background min-w-0">
          {children}
        </main>
      </div>
    </div>
  )
}

