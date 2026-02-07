'use client'

import { useState, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

interface CalendarEvent {
  date: Date
  title: string
  assignmentId: string
  classId: string
}

interface CalendarProps {
  events: CalendarEvent[]
  onDateClick?: (date: Date) => void
  /** Base path for assignment links: 's' for student, 't' for teacher */
  linkBase?: 's' | 't'
}

export function Calendar({ events, onDateClick, linkBase = 's' }: CalendarProps) {
  const [currentWeekStart, setCurrentWeekStart] = useState(() => {
    const today = new Date()
    const dayOfWeek = today.getDay()
    const startOfWeek = new Date(today)
    startOfWeek.setDate(today.getDate() - dayOfWeek)
    startOfWeek.setHours(0, 0, 0, 0)
    return startOfWeek
  })

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const dayNamesShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  // Get the week's dates
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(currentWeekStart)
      date.setDate(currentWeekStart.getDate() + i)
      return date
    })
  }, [currentWeekStart])

  const previousWeek = () => {
    const newDate = new Date(currentWeekStart)
    newDate.setDate(currentWeekStart.getDate() - 7)
    setCurrentWeekStart(newDate)
  }

  const nextWeek = () => {
    const newDate = new Date(currentWeekStart)
    newDate.setDate(currentWeekStart.getDate() + 7)
    setCurrentWeekStart(newDate)
  }

  const goToCurrentWeek = () => {
    const today = new Date()
    const dayOfWeek = today.getDay()
    const startOfWeek = new Date(today)
    startOfWeek.setDate(today.getDate() - dayOfWeek)
    startOfWeek.setHours(0, 0, 0, 0)
    setCurrentWeekStart(startOfWeek)
  }

  const getEventsForDate = (date: Date) => {
    return events.filter(event => {
      const eventDate = new Date(event.date)
      return eventDate.getDate() === date.getDate() &&
        eventDate.getMonth() === date.getMonth() &&
        eventDate.getFullYear() === date.getFullYear()
    })
  }

  const today = new Date()
  const isToday = (date: Date) => {
    return date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
  }

  const formatWeekRange = () => {
    const start = weekDays[0]
    const end = weekDays[6]
    const startMonth = start.toLocaleDateString('en-US', { month: 'short' })
    const endMonth = end.toLocaleDateString('en-US', { month: 'short' })
    
    if (startMonth === endMonth) {
      return `${startMonth} ${start.getDate()} - ${end.getDate()}, ${start.getFullYear()}`
    } else {
      return `${startMonth} ${start.getDate()} - ${endMonth} ${end.getDate()}, ${start.getFullYear()}`
    }
  }

  return (
    <div className="w-full">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">{formatWeekRange()}</h3>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={previousWeek}
            className="h-8 w-8 p-0"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={goToCurrentWeek}
            className="text-xs px-2"
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={nextWeek}
            className="h-8 w-8 p-0"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Week View - Horizontal */}
      <div className="grid grid-cols-7 gap-2">
        {weekDays.map((date, index) => {
          const dayEvents = getEventsForDate(date)
          const isTodayDate = isToday(date)

          return (
            <div
              key={index}
              className={cn(
                'rounded-lg border p-2 flex flex-col min-h-[200px]',
                isTodayDate
                  ? 'border-primary bg-primary/5'
                  : 'border-gray-200 bg-card dark:border-gray-700'
              )}
            >
              {/* Day Header */}
              <div className="flex flex-col mb-2">
                <span className={cn(
                  'text-xs font-medium',
                  isTodayDate ? 'text-primary' : 'text-gray-500'
                )}>
                  {dayNamesShort[index]}
                </span>
                <span className={cn(
                  'text-lg font-semibold',
                  isTodayDate ? 'text-primary' : 'text-gray-900'
                )}>
                  {date.getDate()}
                </span>
                {dayEvents.length > 0 && (
                  <span className="text-xs text-gray-500 mt-1">
                    {dayEvents.length} {dayEvents.length === 1 ? 'due' : 'due'}
                  </span>
                )}
              </div>

              {/* Assignments List */}
              <div className="flex-1 space-y-1.5 overflow-y-auto">
                {dayEvents.length > 0 ? (
                  dayEvents.map((event, idx) => (
                    <Link
                      key={idx}
                      href={`/${linkBase}/${event.classId}/assignments/${event.assignmentId}`}
                      className="block"
                    >
                      <div className="text-xs hover:underline bg-card text-card-foreground rounded px-2 py-1.5 border border-gray-200 dark:border-gray-700 break-words">
                        {event.title}
                      </div>
                    </Link>
                  ))
                ) : (
                  <p className="text-xs text-gray-400 italic">No assignments</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

