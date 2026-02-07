'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, ChevronLeft, FolderPlus } from 'lucide-react'
import { useDashboardLayout } from '@/lib/hooks/use-dashboard-layout'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

// Toggle for testing: set to false to see empty Next state
const NEXT_EXISTS = true

// daysFromNow: negative = past, 0-3 = active/due soon, 4+ = future
const MOCK = {
  user: {
    firstName: 'Alice',
    fullName: 'Alice Johnson',
    status: 'On Track' as 'Behind' | 'On Track' | 'Ahead',
  },
  next: NEXT_EXISTS
    ? { className: 'Algebra I', minutes: 8 }
    : null,
  assignments: [
    { id: 'p1', classId: 'c1', title: 'Quiz 3.1', className: 'Algebra I', dueLabel: 'Overdue 2 days', progress: { done: 2, total: 5 }, daysFromNow: -2 },
    { id: 'p2', classId: 'c2', title: 'Reading Response', className: 'English', dueLabel: 'Overdue 1 day', progress: { done: 0, total: 3 }, daysFromNow: -1 },
    { id: '1', classId: 'c1', title: 'Homework 4.2', className: 'Algebra I', dueLabel: 'Due tomorrow', progress: { done: 3, total: 5 }, daysFromNow: 1 },
    { id: '2', classId: 'c2', title: 'Reading Quiz Prep', className: 'English', dueLabel: 'Due in 2 days', progress: { done: 2, total: 7 }, daysFromNow: 2 },
    { id: '3', classId: 'c1', title: 'Chapter 5 Problems', className: 'Algebra I', dueLabel: 'Due in 5 days', progress: { done: 0, total: 12 }, daysFromNow: 5 },
    { id: '4', classId: 'c2', title: 'Essay Draft', className: 'English', dueLabel: 'Due next week', progress: { done: 1, total: 1 }, daysFromNow: 7 },
  ],
  classes: [
    { id: 'c1', name: 'Algebra I', subject: 'Mathematics', today: { done: 0, total: 0 }, nextDueLabel: 'Practice due tomorrow' },
    { id: 'c2', name: 'English', subject: 'Language Arts', today: { done: 2, total: 3 }, nextDueLabel: 'No upcoming assignments' },
    { id: 'c3', name: 'Biology', subject: 'Science', today: { done: 1, total: 2 }, nextDueLabel: 'Lab report due Friday' },
    { id: 'c4', name: 'History', subject: 'Social Studies', today: { done: 0, total: 0 }, nextDueLabel: 'No upcoming assignments' },
  ],
  stats: {
    dueSoon: 2,
    tomorrowComplete: 1,
    tomorrowTotal: 3,
  },
}

const CARD_WIDTH = 280

const statusColors: Record<string, string> = {
  Behind: 'bg-amber-500',
  'On Track': 'bg-emerald-500',
  Ahead: 'bg-blue-500',
}

function HorizontalCarousel({
  children,
  itemCount,
  startIndex = 0,
  className = '',
}: {
  children: React.ReactNode
  itemCount: number
  startIndex?: number
  className?: string
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = () => {
    const el = scrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 0)
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 2)
  }

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const scrollToStart = () => {
      const scrollPos = startIndex * (CARD_WIDTH + 12)
      el.scrollLeft = Math.min(Math.max(0, scrollPos), el.scrollWidth - el.clientWidth)
      updateScrollState()
    }
    scrollToStart()
    // Re-run after layout (images, fonts, etc. may affect dimensions)
    const t = setTimeout(scrollToStart, 100)
    return () => clearTimeout(t)
  }, [startIndex, itemCount])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.addEventListener('scroll', updateScrollState)
    const ro = new ResizeObserver(updateScrollState)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', updateScrollState)
      ro.disconnect()
    }
  }, [])

  const scroll = (dir: 'left' | 'right') => {
    const el = scrollRef.current
    if (!el) return
    const amount = (CARD_WIDTH + 12) * (dir === 'left' ? -1 : 1)
    el.scrollBy({ left: amount, behavior: 'smooth' })
  }

  const needsCarousel = itemCount > 0

  return (
    <div className={`relative ${className}`}>
      {needsCarousel && (
        <>
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scroll('left')}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-background/90 shadow-sm flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
              aria-label="Scroll left"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
          {canScrollRight && (
            <button
              type="button"
              onClick={() => scroll('right')}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-background/90 shadow-sm flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
              aria-label="Scroll right"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </>
      )}
      <div
        ref={scrollRef}
        className="carousel-scroll flex items-stretch scroll-smooth scrollbar-thin"
        style={{ scrollbarWidth: 'thin' }}
      >
        {children}
      </div>
    </div>
  )
}

interface StudentDashboardProps {
  /** Override mock user with real session data (e.g. firstName from session) */
  user?: { firstName: string; fullName: string; status?: 'Behind' | 'On Track' | 'Ahead' }
}

export function StudentDashboard(props?: StudentDashboardProps) {
  const router = useRouter()
  const mock = MOCK
  const user = props?.user ?? mock.user
  const { next, assignments, classes, stats } = mock
  const { isPhone } = useDashboardLayout()

  // Sort assignments: past (negative) | active (0-3) | future (4+)
  const sortedAssignments = [...assignments].sort((a, b) => a.daysFromNow - b.daysFromNow)
  const firstActiveIndex = sortedAssignments.findIndex((a) => a.daysFromNow >= 0 && a.daysFromNow <= 3)
  const assignmentsStartIndex = firstActiveIndex >= 0 ? firstActiveIndex : 0

  const allClasses = [...classes]
  const showJoinClass = classes.length < 2
  if (showJoinClass) {
    allClasses.push({ id: 'join', name: 'Join a class', subject: '', today: { done: 0, total: 0 }, nextDueLabel: '' })
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
    router.refresh()
  }

  return (
    <div
      className={
        isPhone
          ? 'flex min-h-full flex-col'
          : 'flex min-h-full flex-col flex-1 min-h-0'
      }
    >
      {/* Top bar */}
      <header
        className="flex shrink-0 items-center justify-between pt-6 pb-4"
        style={{ paddingLeft: 'var(--dashboard-margin)', paddingRight: 'var(--dashboard-margin)' }}
      >
        <h1 className={`font-bold tracking-tight mt-1 ${isPhone ? 'text-2xl' : 'text-3xl'}`}>
          Welcome, {user.firstName}
        </h1>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className={`h-2 w-2 rounded-full ${statusColors[user.status ?? 'On Track'] || 'bg-muted-foreground'}`} />
            <span>Status · {user.status ?? 'On Track'}</span>
          </div>
          <div className="w-0.5 h-5 bg-[#c45c3e]" aria-hidden />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-1.5 text-sm font-medium text-foreground hover:text-muted-foreground transition-colors">
                {user.fullName}
                <ChevronDown className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleLogout}>Logout</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Main content - flex to fit viewport, scroll when content overflows */}
      <div
        className="flex-1 min-h-0 flex flex-col overflow-y-auto"
        style={{
          paddingLeft: 'var(--dashboard-margin)',
          paddingRight: 'var(--dashboard-margin)',
          paddingTop: 'var(--dashboard-gap)',
          paddingBottom: 'var(--dashboard-gap)',
          gap: 'var(--dashboard-gap)',
        }}
      >
        {/* Section 1: Next */}
        <section
          className="shrink-0 rounded-xl bg-[#F3F1EE] border border-gray-200"
          style={{ padding: 'var(--dashboard-padding)' }}
        >
          <h2 className="text-base font-semibold" style={{ marginBottom: 'var(--section-gap)' }}>
            Next
          </h2>
          <Card className="bg-white shadow-sm">
            <CardContent className="px-5 pt-5 pb-5">
              {next ? (
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-medium">{next.className}</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      <span className="font-medium text-foreground">{next.minutes} minutes</span> to stay on pace.
                    </p>
                  </div>
                  <Button
                    className="bg-[#c45c3e] hover:bg-[#b04f32] text-white shrink-0"
                    onClick={() => console.log('Start clicked')}
                  >
                    Start
                  </Button>
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-10 px-6">
                  Keep practicing to generate customized recommendations.
                </p>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Section 2: Assignments */}
        <section
          className="carousel-section flex-1 min-h-0 flex flex-col rounded-xl bg-[#F3F1EE] border border-gray-200 shrink-0"
          style={{ padding: 'var(--dashboard-padding)' }}
        >
          <div className="flex items-center justify-between shrink-0" style={{ marginBottom: 'var(--section-gap)' }}>
            <h2 className="text-base font-semibold">Assignments</h2>
            <Link
              href="/s/all/assignments"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              View all
            </Link>
          </div>
          <p className="text-xs text-muted-foreground shrink-0" style={{ marginBottom: 'var(--section-gap)' }}>
            Due Soon: {stats.dueSoon} · Tomorrow: {stats.tomorrowComplete}/{stats.tomorrowTotal} complete
          </p>
          <div className="flex-1 min-h-0 overflow-visible">
          <HorizontalCarousel itemCount={sortedAssignments.length} startIndex={assignmentsStartIndex}>
            {sortedAssignments.map((a) => (
              <Link
                key={a.id}
                href={`/s/${a.classId}/assignments/${a.id}`}
                className="carousel-card"
              >
                <Card className="bg-white shadow-sm hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="px-5 pt-5 pb-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{a.title}</p>
                        <p className="text-sm text-muted-foreground mt-1.5">{a.className}</p>
                        <p className="text-xs text-muted-foreground mt-1">{a.dueLabel}</p>
                      </div>
                      <span className="text-sm font-medium shrink-0 flex items-center">
                        {a.progress.done}/{a.progress.total}
                        <ChevronRight className="h-4 w-4 ml-0.5" />
                      </span>
                    </div>
                    <div className="mt-4 h-1 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#c45c3e] transition-all"
                        style={{
                          width: `${a.progress.total > 0 ? (a.progress.done / a.progress.total) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </HorizontalCarousel>
          </div>
        </section>

        {/* Section 3: Classes */}
        <section
          className="carousel-section flex-1 min-h-0 flex flex-col rounded-xl bg-[#F3F1EE] border border-gray-200 shrink-0"
          style={{ padding: 'var(--dashboard-padding)' }}
        >
          <h2 className="text-base font-semibold shrink-0" style={{ marginBottom: 'var(--section-gap)' }}>
            Classes
          </h2>
          <div className="flex-1 min-h-0">
            <HorizontalCarousel itemCount={allClasses.length} startIndex={Math.floor(allClasses.length / 2) - 1}>
            {allClasses.map((c) => {
              if (c.id === 'join') {
                return (
                  <Link
                    key="join"
                    href="/classes"
                    className="carousel-card"
                  >
                    <Card className="bg-white shadow-sm hover:shadow-md hover:bg-muted/30 transition-all cursor-pointer h-full flex items-center">
                        <CardContent className="px-5 pt-5 pb-4 w-full flex items-center gap-4">
                        <div className="rounded-lg bg-muted p-2.5">
                          <FolderPlus className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="font-medium">Join a class</p>
                          <p className="text-sm text-muted-foreground mt-1">Enter a code or accept an invite</p>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                )
              }
              return (
                <Link
                  key={c.id}
                  href={`/s/${c.id}/dashboard`}
                  className="carousel-card"
                >
                  <Card className="bg-white shadow-sm hover:shadow-md transition-shadow cursor-pointer h-full">
                    <CardContent className="px-5 pt-5 pb-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium">{c.name}</p>
                          <p className="text-sm text-muted-foreground mt-1.5">{c.subject}</p>
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0 flex items-center">
                          Today: {c.today.done}/{c.today.total}
                          <ChevronRight className="h-3 w-3 ml-0.5" />
                        </span>
                      </div>
                      <div className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
                        {c.nextDueLabel && c.nextDueLabel !== 'No upcoming assignments' && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#c45c3e] shrink-0" />
                        )}
                        <span>{c.nextDueLabel || '—'}</span>
                      </div>
                      <div className="mt-3 h-1 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#c45c3e] transition-all"
                          style={{
                            width: `${c.today.total > 0 ? (c.today.done / c.today.total) * 100 : 0}%`,
                          }}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </HorizontalCarousel>
          </div>
        </section>
      </div>
    </div>
  )
}
