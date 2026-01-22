'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { LayoutDashboard, FileText, BookOpen, User } from 'lucide-react'

interface StudentTabsProps {
  classId: string
}

export function StudentTabs({ classId }: StudentTabsProps) {
  const pathname = usePathname()

  const tabs = [
    {
      name: 'Dashboard',
      href: `/s/${classId}/dashboard`,
      icon: LayoutDashboard,
    },
    {
      name: 'Assignments',
      href: `/s/${classId}/assignments`,
      icon: FileText,
    },
    {
      name: 'Study',
      href: `/s/${classId}/study`,
      icon: BookOpen,
    },
    {
      name: 'Profile',
      href: `/s/${classId}/profile`,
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
              (tab.href.includes('/dashboard') && pathname === `/s/${classId}`)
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

