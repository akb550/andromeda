'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMemo, useState } from 'react'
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
  Users,
  Bot,
  Menu,
  X,
} from 'lucide-react'

interface SidebarNavProps {
  classId: string | 'all'
  role: 'STUDENT' | 'TEACHER'
  useHamburger?: boolean
}

export function SidebarNav({ classId, role, useHamburger = false }: SidebarNavProps) {
  const pathname = usePathname()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const { base, mainTabs } = useMemo(() => {
    if (role === 'STUDENT') {
      const base = classId === 'all' ? '/s/all' : `/s/${classId}`
      const mainTabs = [
        {
          name: 'Dashboard',
          href: '/s/all/dashboard',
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
      const base = classId === 'all' ? '/t/all' : `/t/${classId}`
      const mainTabs = [
        {
          name: 'Dashboard',
          href: '/t/all/dashboard',
          icon: LayoutDashboard,
        },
        {
          name: 'Classes',
          href: '/t/all/classes',
          icon: BookOpen,
        },
        {
          name: 'Assignments',
          href: `${base}/assignments`,
          icon: FileText,
        },
        {
          name: 'Insights',
          href: `${base}/insights`,
          icon: BarChart3,
        },
        {
          name: 'Roster',
          href: `${base}/roster`,
          icon: Users,
        },
        {
          name: 'AI Assistant',
          href: `${base}/teaching-assistant`,
          icon: Bot,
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

    // Teacher: Classes is active when on /t/all/classes OR on a specific class page (not /t/all/dashboard)
    if (role === 'TEACHER' && href === '/t/all/classes') {
      if (pathname === '/t/all/classes') return true
      const classPageMatch = pathname.match(/^\/t\/([^/]+)\/(dashboard|classes)(?:\/|$)/)
      if (classPageMatch && classPageMatch[1] !== 'all') return true
    }

    // Special-case: landing on class root should still highlight Dashboard.
    if (href.includes('/dashboard')) {
      if (role === 'STUDENT') {
        if (classId === 'all' && pathname === '/s/all') return true
        if (classId !== 'all' && pathname === `/s/${classId}`) return true
      } else {
        if (classId === 'all' && pathname === '/t/all') return true
        if (pathname === `/t/${classId}`) return true
      }
    }
    return false
  }

  const navContent = (
    <div className="flex h-full flex-col px-3 py-5">
      <div className="flex items-center justify-between px-3 mb-4">
        <Link href={role === 'STUDENT' ? '/s/all/dashboard' : '/t/all/dashboard'} onClick={() => useHamburger && setDrawerOpen(false)}>
          <span className="text-lg font-bold text-stone-900">Andromeda</span>
        </Link>
        {useHamburger && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="p-2 rounded-lg hover:bg-stone-200/50 text-stone-600"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      <nav className="flex-1 space-y-1">
        {mainTabs.map((tab) => {
          const Icon = tab.icon
          const active = isActiveForHref(tab.href)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              onClick={() => useHamburger && setDrawerOpen(false)}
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
  )

  if (useHamburger) {
    return (
      <>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="fixed left-2 top-4 z-40 flex h-9 w-9 items-center justify-center rounded-lg bg-white border border-stone-200 shadow-sm text-stone-700 hover:bg-stone-50"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        {drawerOpen && (
          <>
            <div
              className="fixed inset-0 z-40 bg-black/30"
              onClick={() => setDrawerOpen(false)}
              aria-hidden
            />
            <aside
              className={cn(
                'fixed top-0 left-0 z-50 w-[260px] h-dvh bg-[#eeece9] text-stone-600 border-r border-[#e6e4e1] shadow-xl transition-transform',
                drawerOpen ? 'translate-x-0' : '-translate-x-full'
              )}
            >
              {navContent}
            </aside>
          </>
        )}
      </>
    )
  }

  return (
    <aside className="w-[260px] shrink-0 border-r border-[#e6e4e1] bg-[#eeece9] text-stone-600 transition-colors">
      {navContent}
    </aside>
  )
}
