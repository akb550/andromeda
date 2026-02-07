'use client'

import { useRef, useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

const CARD_WIDTH = 280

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

// ─── Mock data ─────────────────────────────────────────────────────────────

const MOCK_CLASSES = [
  {
    id: 'c1',
    name: 'Algebra I',
    period: 'Period 1',
    todayDone: 10,
    todayTotal: 25,
    behindCount: 3,
    completionDone: 3,
    completionTotal: 5,
  },
  {
    id: 'c2',
    name: 'Biology',
    period: 'Period 2',
    todayDone: 18,
    todayTotal: 23,
    behindCount: 1,
    completionDone: 1,
    completionTotal: 2,
  },
  {
    id: 'c3',
    name: 'English',
    period: 'Period 3',
    todayDone: 14,
    todayTotal: 20,
    behindCount: 2,
    completionDone: 2,
    completionTotal: 7,
  },
  {
    id: 'c4',
    name: 'History',
    period: 'Period 4',
    todayDone: 8,
    todayTotal: 15,
    behindCount: 4,
    completionDone: 4,
    completionTotal: 6,
  },
]

const MOCK_ASSIGNMENTS = [
  {
    id: 'a1',
    title: 'Homework 4.2',
    className: 'Algebra I',
    bucket: 'recent' as const,
    dueLabel: 'Grading',
    status: 'Grading',
    progressDone: 4,
    progressTotal: 5,
  },
  {
    id: 'a2',
    title: 'Cellular Respiration Lab',
    className: 'Biology',
    bucket: 'recent' as const,
    dueLabel: 'Due today',
    progressDone: 0,
    progressTotal: 23,
  },
  {
    id: 'a3',
    title: 'Reading Quiz Prep',
    className: 'English',
    bucket: 'upcoming' as const,
    dueLabel: 'Due tomorrow',
    progressDone: 2,
    progressTotal: 20,
  },
  {
    id: 'a4',
    title: 'Argumentative Essay',
    className: 'English',
    bucket: 'upcoming' as const,
    dueLabel: 'Due next Tuesday',
    progressDone: 2,
    progressTotal: 20,
  },
  {
    id: 'a5',
    title: 'Chapter 5 Problems',
    className: 'Algebra I',
    bucket: 'upcoming' as const,
    dueLabel: 'Due in 5 days',
    progressDone: 0,
    progressTotal: 12,
  },
]

const MOCK_STUDENTS = [
  { id: 's1', name: 'Jake Smith', classNames: ['Algebra I'], missingCount: 2 },
  { id: 's2', name: 'Emily Johnson', classNames: ['Biology'], missingCount: 0 },
  { id: 's3', name: 'Michael Davis', classNames: ['Algebra I'], missingCount: 1 },
  { id: 's4', name: 'Sarah Lee', classNames: ['English'], missingCount: 0 },
  { id: 's5', name: 'Daniel Martinez', classNames: ['Algebra I', 'Biology'], missingCount: 3 },
  { id: 's6', name: 'Rachel Green', classNames: ['Biology'], missingCount: 0 },
  { id: 's7', name: 'Chloe Brown', classNames: ['English'], missingCount: 0 },
  { id: 's8', name: 'Ethan Wilson', classNames: ['History'], missingCount: 1 },
  { id: 's9', name: 'Olivia Taylor', classNames: ['Algebra I'], missingCount: 0 },
  { id: 's10', name: 'James Anderson', classNames: ['Biology'], missingCount: 2 },
  { id: 's11', name: 'Sophia Clark', classNames: ['English'], missingCount: 0 },
  { id: 's12', name: 'Benjamin Wright', classNames: ['Algebra I', 'History'], missingCount: 0 },
  { id: 's13', name: 'Isabella Hall', classNames: ['Biology'], missingCount: 1 },
  { id: 's14', name: 'Lucas King', classNames: ['English'], missingCount: 0 },
  { id: 's15', name: 'Mia Scott', classNames: ['History'], missingCount: 2 },
  { id: 's16', name: 'Henry Adams', classNames: ['Algebra I'], missingCount: 0 },
  { id: 's17', name: 'Ava Nelson', classNames: ['Biology'], missingCount: 0 },
  { id: 's18', name: 'Alexander Hill', classNames: ['English'], missingCount: 1 },
  { id: 's19', name: 'Charlotte Baker', classNames: ['History'], missingCount: 0 },
  { id: 's20', name: 'Sebastian Carter', classNames: ['Algebra I'], missingCount: 4 },
  { id: 's21', name: 'Noah Thompson', classNames: ['Biology'], missingCount: 0 },
  { id: 's22', name: 'Emma White', classNames: ['English'], missingCount: 0 },
  { id: 's23', name: 'Liam Harris', classNames: ['History'], missingCount: 1 },
  { id: 's24', name: 'Aria Martin', classNames: ['Algebra I'], missingCount: 0 },
  { id: 's25', name: 'Mason Garcia', classNames: ['Biology'], missingCount: 0 },
  { id: 's26', name: 'Harper Robinson', classNames: ['English'], missingCount: 2 },
  { id: 's27', name: 'Ella Clark', classNames: ['History'], missingCount: 0 },
  { id: 's28', name: 'William Rodriguez', classNames: ['Algebra I'], missingCount: 0 },
  { id: 's29', name: 'Grace Lewis', classNames: ['Biology'], missingCount: 0 },
  { id: 's30', name: 'Oliver Walker', classNames: ['English'], missingCount: 0 },
  { id: 's31', name: 'Lily Hall', classNames: ['History'], missingCount: 0 },
  { id: 's32', name: 'Elijah Young', classNames: ['Algebra I'], missingCount: 1 },
  { id: 's33', name: 'Zoe Allen', classNames: ['Biology'], missingCount: 0 },
  { id: 's34', name: 'Jack King', classNames: ['English'], missingCount: 0 },
  { id: 's35', name: 'Abigail Wright', classNames: ['History'], missingCount: 0 },
  { id: 's36', name: 'Lucas Scott', classNames: ['Algebra I'], missingCount: 0 },
  { id: 's37', name: 'Evelyn Torres', classNames: ['Biology'], missingCount: 1 },
  { id: 's38', name: 'Aiden Nguyen', classNames: ['English'], missingCount: 0 },
  { id: 's39', name: 'Scarlett Hill', classNames: ['History'], missingCount: 0 },
  { id: 's40', name: 'Jackson Flores', classNames: ['Algebra I'], missingCount: 0 },
]

// ─── Sub-components ────────────────────────────────────────────────────────

function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? (done / total) * 100 : 0
  return (
    <div className="flex items-center gap-2">
      <div className="h-1 flex-1 min-w-0 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-[#c45c3e] transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
        {done}/{total}
      </span>
    </div>
  )
}

// ─── TeacherDashboard ──────────────────────────────────────────────────────

export interface ClassForDashboard {
  id: string
  name: string
  period?: string
  todayDone: number
  todayTotal: number
  behindCount: number
  completionDone: number
  completionTotal: number
}

interface TeacherDashboardAllProps {
  classes?: ClassForDashboard[]
  firstName?: string
}

export function TeacherDashboardAll({ classes: classesProp, firstName }: TeacherDashboardAllProps) {
  const classes = classesProp ?? MOCK_CLASSES
  const assignments = MOCK_ASSIGNMENTS
  const students = MOCK_STUDENTS

  const recentAssignments = assignments.filter((a) => a.bucket === 'recent').slice(0, 2)
  const upcomingAssignments = assignments.filter((a) => a.bucket === 'upcoming').slice(0, 2)

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {firstName && (
        <header
          className="shrink-0 pt-6 pb-4"
          style={{ paddingLeft: 'var(--dashboard-margin)', paddingRight: 'var(--dashboard-margin)' }}
        >
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Welcome, {firstName}
          </h1>
        </header>
      )}
      {/* Main content - 2 columns, no scroll */}
      <div
        className="flex-1 min-h-0 flex gap-[var(--dashboard-gap)] overflow-hidden"
        style={{
          paddingLeft: 'var(--dashboard-margin)',
          paddingRight: 'var(--dashboard-margin)',
          paddingTop: 'var(--dashboard-gap)',
          paddingBottom: 'var(--dashboard-gap)',
        }}
      >
        {/* Left column ~70% */}
        <div className="flex-[7] min-w-0 flex flex-col gap-[var(--dashboard-gap)] overflow-hidden">
          {/* Section 1: Classes */}
          <section
            className="carousel-section shrink-0 rounded-xl bg-[#F3F1EE] border border-gray-200 flex flex-col"
            style={{ padding: 'var(--dashboard-padding)' }}
          >
            <h2 className="text-base font-semibold" style={{ marginBottom: 'var(--section-gap)' }}>
              Classes
            </h2>
            <HorizontalCarousel itemCount={classes.length} startIndex={0}>
              {classes.map((c) => (
                <Link
                  key={c.id}
                  href={`/t/${c.id}/dashboard`}
                  className="carousel-card"
                >
                  <Card className="bg-white shadow-sm hover:shadow-md transition-shadow cursor-pointer h-full">
                    <CardContent className="px-5 pt-5 pb-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{c.name}</p>
                          <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                            {c.period}
                            <ChevronRight className="h-3 w-3 shrink-0" />
                          </p>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mt-2">
                        Today: <span className="font-medium text-foreground">{c.todayDone}</span> / {c.todayTotal} completed
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">Behind: {c.behindCount}</p>
                      <div className="mt-3">
                        <ProgressBar done={c.completionDone} total={c.completionTotal} />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </HorizontalCarousel>
          </section>

          {/* Section 2: Assignments */}
          <section
            className="flex-1 min-h-0 rounded-xl bg-[#F3F1EE] border border-gray-200 flex flex-col"
            style={{ padding: 'var(--dashboard-padding)' }}
          >
            <div className="flex items-center justify-between shrink-0" style={{ marginBottom: 'var(--section-gap)' }}>
              <h2 className="text-base font-semibold">Assignments</h2>
              <Link
                href="/t/all/assignments"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                View all
              </Link>
            </div>
            <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-y-auto">
              <div className="shrink-0">
                <p className="text-xs text-muted-foreground mb-2">Recent</p>
                <div className="grid grid-cols-2 gap-3">
                  {recentAssignments.map((a) => (
                    <Card key={a.id} className="bg-white shadow-sm">
                      <CardContent className="px-5 pt-5 pb-4">
                        <p className="font-medium truncate">{a.title}</p>
                        <p className="text-sm text-muted-foreground mt-1 truncate">{a.className}</p>
                        <span className="inline-block mt-2 text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground">
                          {a.status ?? a.dueLabel}
                        </span>
                        <div className="mt-3">
                          <ProgressBar done={a.progressDone} total={a.progressTotal} />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
              <div className="shrink-0">
                <p className="text-xs text-muted-foreground mb-2">Upcoming</p>
                <div className="grid grid-cols-2 gap-3">
                  {upcomingAssignments.map((a) => (
                    <Card key={a.id} className="bg-white shadow-sm">
                      <CardContent className="px-5 pt-5 pb-4">
                        <p className="font-medium truncate">{a.title}</p>
                        <p className="text-sm text-muted-foreground mt-1 truncate">{a.className}</p>
                        <span className="inline-block mt-2 text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground">
                          {a.dueLabel}
                        </span>
                        <div className="mt-3">
                          <ProgressBar done={a.progressDone} total={a.progressTotal} />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right column ~30% - Students, scrollable */}
        <section
          className="flex-[3] min-w-0 rounded-xl bg-[#F3F1EE] border border-gray-200 flex flex-col overflow-hidden"
          style={{ padding: 'var(--dashboard-padding)' }}
        >
          <h2 className="text-base font-semibold shrink-0" style={{ marginBottom: 'var(--section-gap)' }}>
            Students
          </h2>
          <div className="flex-1 min-h-0 overflow-y-auto">
            <div className="space-y-1.5 pr-1">
              {students.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    console.log('Navigate to /t/student/', s.id)
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-lg bg-white px-4 py-2.5 text-left hover:bg-muted/50 transition-colors border border-gray-100"
                >
                  <span className="text-sm font-medium truncate">{s.name}</span>
                  {s.missingCount > 0 ? (
                    <span className="text-sm text-red-600 shrink-0">
                      {s.missingCount} missing
                    </span>
                  ) : s.classNames.length === 1 ? (
                    <span className="text-sm text-muted-foreground truncate shrink-0">
                      {s.classNames[0]}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground shrink-0">
                      {s.classNames.length} classes
                    </span>
                  )}
                </button>
              ))}
              <Link
                href="/t/all/roster"
                className="block w-full rounded-lg bg-white px-4 py-2.5 text-center text-sm text-muted-foreground hover:bg-muted/50 transition-colors border border-gray-100"
              >
                View rosters
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
