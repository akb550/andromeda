'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useDashboardLayout } from '@/lib/hooks/use-dashboard-layout'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface NavProps {
  user: {
    id: string
    name: string
    email: string
    role: string
  } | null
  classes?: Array<{ id: string; name: string; subject: string }>
  currentClassId?: string
  /** Teacher only: class status e.g. "Stable" */
  classStatus?: string
}

export function Nav({ user, currentClassId, classStatus = 'Stable' }: NavProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { useHamburger } = useDashboardLayout()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
    router.refresh()
  }

  const isTeacherOrStudentArea = pathname?.startsWith('/t/') || pathname?.startsWith('/s/')
  const isCreateAssignmentFlow = pathname?.includes('/assignments/new')
  const hamburgerVisible =
    isTeacherOrStudentArea &&
    (useHamburger || (pathname?.startsWith('/t/') && isCreateAssignmentFlow))

  if (!mounted || !user) return null

  const dashboardLink = currentClassId
    ? user.role === 'TEACHER'
      ? currentClassId === 'all'
        ? '/t/all/dashboard'
        : `/t/${currentClassId}/dashboard`
      : currentClassId === 'all'
      ? '/s/all/dashboard'
      : `/s/${currentClassId}/dashboard`
    : user.role === 'STUDENT'
    ? '/s/all/dashboard'
    : user.role === 'TEACHER'
    ? '/t/all/dashboard'
    : '/classes'

  return (
    <nav
      className={cn(
        'sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 py-4 pr-6',
        hamburgerVisible ? 'pl-14' : 'pl-6'
      )}
    >
      <div className="flex items-center justify-between">
        <Link href={dashboardLink} className="text-2xl font-bold">
          Andromeda
        </Link>

        <div className="flex items-center gap-4">
          {user.role === 'TEACHER' && (
            <>
              <span className="text-sm text-muted-foreground">
                Class status: {classStatus}
              </span>
              <div className="w-0.5 h-5 bg-[#c45c3e]" aria-hidden />
            </>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center gap-1.5">
                {user.name}
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleLogout}>Logout</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </nav>
  )
}
