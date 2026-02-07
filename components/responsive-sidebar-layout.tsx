'use client'

import { useDashboardLayout } from '@/lib/hooks/use-dashboard-layout'
import { SidebarNav } from '@/components/sidebar-nav'
import { cn } from '@/lib/utils'

interface ResponsiveSidebarLayoutProps {
  classId: string
  role: 'STUDENT' | 'TEACHER'
  children: React.ReactNode
  mainClassName?: string
}

export function ResponsiveSidebarLayout({
  classId,
  role,
  children,
  mainClassName,
}: ResponsiveSidebarLayoutProps) {
  const { useHamburger } = useDashboardLayout()

  return (
    <>
      <SidebarNav classId={classId} role={role} useHamburger={useHamburger} />
      <main
        className={cn(
          'flex-1 overflow-y-auto min-w-0 flex flex-col',
          useHamburger && 'pl-10',
          mainClassName
        )}
      >
        {children}
      </main>
    </>
  )
}
