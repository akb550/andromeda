'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface Assignment {
  id: string
  title: string
  dueAt: string | null
  classId?: string
  className?: string
  questions: Array<{
    id: string
    attempts: Array<{
      userId: string
    }>
  }>
}

interface AssignmentsClientProps {
  assignments: Assignment[]
  userId: string
  classId: string
}

export function AssignmentsClient({ assignments, userId, classId }: AssignmentsClientProps) {
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'past' | 'missing'>('all')

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const filteredAssignments = assignments.filter((assignment) => {
    const totalQuestions = assignment.questions.length
    const completedQuestions = assignment.questions.filter((q) =>
      q.attempts.some((a) => a.userId === userId)
    ).length
    const isComplete = completedQuestions === totalQuestions && totalQuestions > 0
    const dueDate = assignment.dueAt ? new Date(assignment.dueAt) : null

    if (filter === 'upcoming') {
      return !dueDate || dueDate >= today
    }
    if (filter === 'past') {
      return dueDate && dueDate < today
    }
    if (filter === 'missing') {
      return !isComplete && dueDate && dueDate < today
    }
    return true
  })

  return (
    <div>
      <div className="mb-6">
        <Tabs value={filter} onValueChange={(v: string) => setFilter(v as typeof filter)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
            <TabsTrigger value="past">Past</TabsTrigger>
            <TabsTrigger value="missing">Missing</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredAssignments.map((assignment) => {
          const totalQuestions = assignment.questions.length
          const completedQuestions = assignment.questions.filter((q) =>
            q.attempts.some((a) => a.userId === userId)
          ).length
          const isComplete = completedQuestions === totalQuestions && totalQuestions > 0
          const dueDate = assignment.dueAt ? new Date(assignment.dueAt) : null
          const isOverdue = dueDate && dueDate < today && !isComplete

          return (
            <Card key={assignment.id} className={isOverdue ? 'border-red-300' : ''}>
              <CardHeader>
                <CardTitle className="text-lg">{assignment.title}</CardTitle>
                <CardDescription>
                  {dueDate
                    ? `Due: ${dueDate.toLocaleDateString()}`
                    : 'No due date'}
                  {isOverdue && (
                    <span className="ml-2 text-red-600 font-medium">(Overdue)</span>
                  )}
                  {(assignment as any).className && classId === 'all' && (
                    <span className="block mt-1 text-xs">{(assignment as any).className}</span>
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-4">
                  <div className="mb-2 flex justify-between text-sm">
                    <span>Progress</span>
                    <span>
                      {completedQuestions} / {totalQuestions}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-gray-200">
                    <div
                      className="h-2 rounded-full bg-primary"
                      style={{
                        width: `${totalQuestions > 0 ? (completedQuestions / totalQuestions) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
                <Link href={`/s/${(assignment as any).classId || classId}/assignments/${assignment.id}`}>
                  <Button className="w-full" variant={isComplete ? 'outline' : 'default'}>
                    {isComplete ? 'Review' : completedQuestions === 0 ? 'Start' : 'Continue'}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {filteredAssignments.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600">
              {filter === 'missing'
                ? 'No missing assignments. Great job!'
                : filter === 'upcoming'
                ? 'No upcoming assignments.'
                : filter === 'past'
                ? 'No past assignments.'
                : 'No assignments available.'}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

