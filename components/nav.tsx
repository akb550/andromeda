'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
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
}

export function Nav({ user, currentClassId }: NavProps) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
    router.refresh()
  }

  if (!mounted || !user) return null

  const dashboardLink = currentClassId
    ? user.role === 'TEACHER'
      ? `/t/${currentClassId}/dashboard`
      : `/s/${currentClassId}/dashboard`
    : user.role === 'STUDENT'
    ? '/s/all/dashboard'
    : '/classes'

  return (
    <nav className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-6 py-4">
      <div className="flex items-center justify-between">
        <Link href={dashboardLink} className="text-2xl font-bold">
          Andromeda
        </Link>

        <div className="flex items-center gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost">{user.name}</Button>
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
