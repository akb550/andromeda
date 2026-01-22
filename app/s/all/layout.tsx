import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { Nav } from '@/components/nav'
import { SidebarNav } from '@/components/sidebar-nav'

export default async function AllClassesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getSession()
  if (!session || session.role !== 'STUDENT') redirect('/login')

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      <Nav user={session} currentClassId="all" />
      <div className="flex flex-1 overflow-hidden min-h-0">
        <SidebarNav classId="all" role="STUDENT" />
        <main className="flex-1 overflow-y-auto bg-background min-w-0">
          {children}
        </main>
      </div>
    </div>
  )
}

