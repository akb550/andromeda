'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  FileText,
  BookOpen,
  User,
  BarChart3,
  Target,
  RotateCcw,
  History,
} from 'lucide-react'

interface SidebarNavProps {
  classId: string | 'all'
  role: 'STUDENT' | 'TEACHER'
}

export function SidebarNav({ classId, role }: SidebarNavProps) {
  const pathname = usePathname()

  const { base, mainTabs } = useMemo(() => {
    if (role === 'STUDENT') {
      const base = classId === 'all' ? '/s/all' : `/s/${classId}`
      const mainTabs = [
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
      return { base, mainTabs }
    } else {
      const base = `/t/${classId}`
      const mainTabs = [
        {
          name: 'Dashboard',
          href: `${base}/dashboard`,
          icon: LayoutDashboard,
        },
        {
          name: 'Insights',
          href: `${base}/insights`,
          icon: BarChart3,
        },
        {
          name: 'My Classes',
          href: `${base}/classes`,
          icon: BookOpen,
        },
        {
          name: 'Profile',
          href: `${base}/profile`,
          icon: User,
        },
      ]
      return { base, mainTabs }
    }
  }, [classId, role])

  const isActiveForHref = (href: string) => {
    if (!pathname) return false
    if (pathname === href) return true
    if (pathname.startsWith(href + '/')) return true

    // Special-case: landing on class root should still highlight Dashboard.
    if (href.includes('/dashboard')) {
      if (role === 'STUDENT') {
        if (classId === 'all' && pathname === '/s/all') return true
        if (classId !== 'all' && pathname === `/s/${classId}`) return true
      } else {
        if (pathname === `/t/${classId}`) return true
      }
    }
    return false
  }

  return (
    <aside className="w-[220px] shrink-0 border-r border-[#e6e4e1] bg-[#eeece9] text-stone-600 transition-colors">
      <div className="flex h-full flex-col px-3 py-5">
        <nav className="flex-1 space-y-1">
          {mainTabs.map((tab) => {
            const Icon = tab.icon
            const active = isActiveForHref(tab.href)
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-500 hover:bg-stone-200/50 hover:text-stone-900'
                )}
              >
                <Icon
                  className={cn(
                    'h-5 w-5 transition-colors',
                    active
                      ? 'text-stone-900'
                      : 'text-stone-400 group-hover:text-stone-900'
                  )}
                />
                <span className="truncate">{tab.name}</span>
              </Link>
            )
          })}
        </nav>
      </div>
    </aside>
  )
}
