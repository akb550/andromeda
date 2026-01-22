'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { LayoutDashboard, BookOpen, User } from 'lucide-react'

interface TeacherTabsProps {
  classId: string
}

export function TeacherTabs({ classId }: TeacherTabsProps) {
  const pathname = usePathname()

  const tabs = [
    {
      name: 'Dashboard',
      href: `/t/${classId}/dashboard`,
      icon: LayoutDashboard,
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

  return (
    <div className="border-b bg-background">
      <div className="mx-auto max-w-7xl px-4">
        <nav className="flex gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = pathname?.startsWith(tab.href) ||
              (tab.href.includes('/dashboard') && pathname === `/t/${classId}`)
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  'flex items-center gap-2 border-b-2 border-transparent px-4 py-3 text-sm font-medium transition-colors',
                  isActive
                    ? 'border-primary text-primary'
                    : 'text-gray-600 hover:border-gray-300 hover:text-gray-900'
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.name}
              </Link>
            )
          })}
        </nav>
      </div>
    </div>
  )
}

