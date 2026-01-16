'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { LayoutDashboard, FileText, BookOpen, User, BarChart3, Target, RotateCcw, History } from 'lucide-react'

interface SidebarNavProps {
  classId: string | 'all'
  role: 'STUDENT' | 'TEACHER'
}

export function SidebarNav({ classId, role }: SidebarNavProps) {
  const pathname = usePathname()

  const tabs = useMemo(() => {
    if (role === 'STUDENT') {
      const base = classId === 'all' ? '/s/all' : `/s/${classId}`
      return [
        {
          name: 'Dashboard',
          href: `${base}/dashboard`,
          icon: LayoutDashboard,
        },
        {
          name: 'Assignments',
          href: `${base}/assignments`,
          icon: FileText,
        },
        {
          name: 'Skills',
          href: `${base}/skills`,
          icon: Target,
        },
        {
          name: 'Review',
          href: `${base}/review`,
          icon: RotateCcw,
        },
        {
          name: 'Study',
          href: `${base}/study`,
          icon: BookOpen,
        },
        {
          name: 'Practice History',
          href: `${base}/practice/history`,
          icon: History,
        },
        {
          name: 'Profile',
          href: `${base}/profile`,
          icon: User,
        },
      ]
    } else {
      return [
        {
          name: 'Dashboard',
          href: `/t/${classId}/dashboard`,
          icon: LayoutDashboard,
        },
        {
          name: 'Insights',
          href: `/t/${classId}/insights`,
          icon: BarChart3,
        },
        {
          name: 'My Classes',
          href: `/t/${classId}/classes`,
          icon: BookOpen,
        },
        {
          name: 'Profile',
          href: `/t/${classId}/profile`,
          icon: User,
        },
      ]
    }
  }, [classId, role])

  return (
    <div className="flex h-full w-64 flex-shrink-0 flex-col border-r bg-white">
      <nav className="flex flex-col gap-1 p-4 flex-1">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = pathname?.startsWith(tab.href) || 
            (tab.href.includes('/dashboard') && (pathname === `/s/${classId}` || pathname === `/t/${classId}` || (classId === 'all' && pathname === '/s/all')))
          
          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch={true}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium cursor-pointer select-none',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-gray-700 hover:bg-gray-100 active:bg-gray-200'
              )}
              style={{ transition: 'none' }}
            >
              <Icon className="h-5 w-5 flex-shrink-0" />
              <span>{tab.name}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
