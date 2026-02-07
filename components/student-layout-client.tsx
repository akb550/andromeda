'use client'

import { useDashboardLayout } from '@/lib/hooks/use-dashboard-layout'
import { SidebarNav } from '@/components/sidebar-nav'
import { cn } from '@/lib/utils'

interface StudentLayoutClientProps {
  classId: string
  children: React.ReactNode
}

export function StudentLayoutClient({ classId, children }: StudentLayoutClientProps) {
  const { useHamburger } = useDashboardLayout()

  return (
    <div className="h-dvh bg-[#eeece9] flex overflow-hidden">
      <SidebarNav classId={classId} role="STUDENT" useHamburger={useHamburger} />
      <main
        className={cn(
          'flex-1 min-w-0 flex flex-col min-h-0 bg-[#eeece9]',
          useHamburger ? 'overflow-y-auto pl-10' : 'overflow-y-auto'
        )}
      >
        {children}
      </main>
    </div>
  )
}
