'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useDashboardLayout } from '@/lib/hooks/use-dashboard-layout'
import { SidebarNav } from '@/components/sidebar-nav'
import { cn } from '@/lib/utils'

interface TeacherLayoutClientProps {
  classId: string | 'all'
  children: React.ReactNode
}

export function TeacherLayoutClient({ classId, children }: TeacherLayoutClientProps) {
  const pathname = usePathname()
  const { useHamburger } = useDashboardLayout()

  // Use hamburger on all screen sizes when in the Create Assignment flow (needs max space)
  const isCreateAssignmentFlow = pathname?.includes('/assignments/new')
  const useHamburgerForLayout = useHamburger || isCreateAssignmentFlow

  // Prevent document-level scroll when in create assignment flow
  useEffect(() => {
    if (!isCreateAssignmentFlow) return
    const prev = document.documentElement.style.overflow
    const prevBody = document.body.style.overflow
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = prev
      document.body.style.overflow = prevBody
    }
  }, [isCreateAssignmentFlow])

  return (
    <div className="flex flex-1 overflow-hidden min-h-0">
      <SidebarNav classId={classId} role="TEACHER" useHamburger={useHamburgerForLayout} />
      <main
        className={cn(
          'flex min-h-0 flex-1 flex-col bg-background min-w-0',
          useHamburgerForLayout && 'pl-10',
          isCreateAssignmentFlow ? 'overflow-hidden' : 'overflow-y-auto'
        )}
      >
        {isCreateAssignmentFlow ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {children}
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  )
}
