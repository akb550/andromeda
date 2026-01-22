'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

interface Question {
  id: string
  prompt: string
  skill: {
    name: string
  }
  attempts: Array<{
    id: string
    isCorrect: boolean
    user: {
      id: string
      name: string
    }
  }>
}

interface Assignment {
  id: string
  title: string
  status: string
  questions: Question[]
}

export function AssignmentDetailsClient({
  assignment,
  classId,
  completionRate,
}: {
  assignment: Assignment
  classId: string
  completionRate: number
}) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleLockAndPublish = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/assignments/${assignment.id}/publish`, {
        method: 'POST',
      })

      if (res.ok) {
        router.refresh()
      }
    } catch (err) {
      console.error('Publish error:', err)
    } finally {
      setLoading(false)
    }
  }

  // Calculate accuracy per question
  const questionStats = assignment.questions.map((question) => {
    const attempts = question.attempts
    const correct = attempts.filter((a) => a.isCorrect).length
    const total = attempts.length
    const accuracy = total > 0 ? (correct / total) * 100 : 0

    // Get unique students who attempted
    const students = new Set(attempts.map((a) => a.user.id))

    return {
      ...question,
      accuracy: Math.round(accuracy),
      attempts: total,
      students: students.size,
    }
  })

  return (
    <div className="space-y-6">
      {assignment.status === 'DRAFT' && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Assignment is in Draft status</h3>
                <p className="text-sm text-gray-600">
                  Lock and publish to make it available to students
                </p>
              </div>
              <Button onClick={handleLockAndPublish} disabled={loading}>
                {loading ? 'Publishing...' : 'Lock & Publish'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Questions & Performance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {questionStats.map((question, idx) => (
              <div key={question.id} className="rounded-xl border p-4">
                <div className="mb-2 flex items-start justify-between">
                  <div className="flex-1">
                    <div className="mb-1 text-sm font-medium">
                      Question {idx + 1} - {question.skill.name}
                    </div>
                    <div className="text-sm text-gray-600">{question.prompt}</div>
                  </div>
                  <div className="ml-4 text-right">
                    <div className="text-sm font-medium">{question.accuracy}%</div>
                    <div className="text-xs text-gray-600">
                      {question.students} students
                    </div>
                  </div>
                </div>
                <div className="mt-2 h-2 w-full rounded-full bg-gray-200">
                  <div
                    className={`h-2 rounded-full ${
                      question.accuracy >= 70
                        ? 'bg-green-500'
                        : question.accuracy >= 50
                        ? 'bg-yellow-500'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${question.accuracy}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Export Button */}
      <Card>
        <CardHeader>
          <CardTitle>Export Data</CardTitle>
        </CardHeader>
        <CardContent>
          <Link href={`/api/assignments/${assignment.id}/export`}>
            <Button variant="outline" className="w-full md:w-auto">
              Download CSV Report
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}

