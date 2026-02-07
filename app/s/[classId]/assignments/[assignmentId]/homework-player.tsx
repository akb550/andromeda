'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { RadialProgress } from '@/components/ui/radial-progress'
import { DrawingCanvas } from '@/components/ui/drawing-canvas'
import { LaTeXRenderer } from '@/components/create-assignment/latex-renderer'

interface Question {
  id: string
  type: string
  prompt: string
  choices: string | null
  answerKey: string
  skillId: string
  difficulty: number
  skill?: {
    id: string
    name: string
  } | null
  attempts?: Array<{
    id: string
    response: string
    isCorrect: boolean
  }>
}

interface Assignment {
  id: string
  title: string
  feedbackPolicy?: string
  questions: Question[]
}

export function HomeworkPlayer({
  assignment,
  userId,
  classId,
  hasActiveAttempts,
}: {
  assignment: Assignment
  userId: string
  classId: string
  hasActiveAttempts: boolean
}) {
  const router = useRouter()
  const [currentIndex, setCurrentIndex] = useState(0)
  const [response, setResponse] = useState('')
  const [workspace, setWorkspace] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [questionAttempts, setQuestionAttempts] = useState<Record<string, Array<{ id: string; response: string; isCorrect: boolean }>>>({})

  const question = assignment.questions[currentIndex]
  // Use local state for attempts, fallback to prop if not in state
  const attempts = questionAttempts[question?.id] || question?.attempts || []
  const hasPreviousAttempt = attempts.length > 0
  const latestAttempt = attempts.length > 0 ? attempts[0] : null

  // Initialize attempts from props
  useEffect(() => {
    const initialAttempts: Record<string, Array<{ id: string; response: string; isCorrect: boolean }>> = {}
    assignment.questions.forEach((q) => {
      if (q.attempts && q.attempts.length > 0) {
        initialAttempts[q.id] = q.attempts
      }
    })
    setQuestionAttempts(initialAttempts)
  }, [assignment.questions])

  useEffect(() => {
    if (hasPreviousAttempt && latestAttempt) {
      try {
        const parsedResponse = JSON.parse(latestAttempt.response)
        setResponse(typeof parsedResponse === 'object' && parsedResponse.value ? parsedResponse.value : latestAttempt.response)
      } catch {
        setResponse(latestAttempt.response)
      }
      setIsCorrect(latestAttempt.isCorrect)
      setSubmitted(true)
    } else {
      // Reset state when no previous attempt exists
      setResponse('')
      setIsCorrect(null)
      setSubmitted(false)
    }
  }, [question?.id, hasPreviousAttempt, latestAttempt])

  const handleSubmit = async () => {
    if (!response.trim()) return

    setLoading(true)
    try {
      const res = await fetch('/api/attempts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: question.id,
          assignmentId: assignment.id,
          response,
        }),
      })

      const data = await res.json()

      setIsCorrect(data.isCorrect)
      setSubmitted(true)

      // Update local attempts state
      setQuestionAttempts((prev) => {
        const newAttempts = { ...prev }
        if (!newAttempts[question.id]) {
          newAttempts[question.id] = []
        }
        // Add the new attempt at the beginning
        newAttempts[question.id] = [
          {
            id: data.attempt.id || Date.now().toString(),
            response: JSON.stringify({ value: response }),
            isCorrect: data.isCorrect,
          },
          ...newAttempts[question.id],
        ]
        return newAttempts
      })

      // Check if this was the last question
      if (currentIndex === assignment.questions.length - 1) {
        // Check if all questions are complete
        const allComplete = assignment.questions.every(
          (q) => q.id === question.id || (q.attempts && q.attempts.length > 0)
        )

        if (allComplete) {
          // Generate personalized practice set
          await fetch('/api/personalized-sets/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              assignmentId: assignment.id,
              classId,
            }),
          })

          setTimeout(() => {
            setCompleted(true)
          }, 2000)
        }
      }
    } catch (err) {
      console.error('Submit error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleNext = () => {
    if (currentIndex < assignment.questions.length - 1) {
      setCurrentIndex(currentIndex + 1)
    } else {
      router.push(`/s/${classId}/home`)
    }
  }

  const handleRetry = () => {
    setResponse('')
    setSubmitted(false)
    setIsCorrect(null)
  }

  if (completed) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle>Assignment Complete!</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4">Great job completing the assignment.</p>
            <p className="mb-4">
              A personalized practice set has been generated based on your performance.
            </p>
            <Button onClick={() => router.push(`/s/${classId}/home`)}>
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  if (!question) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Card>
          <CardContent>
            <p>Question not found.</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  const progress = ((currentIndex + 1) / assignment.questions.length) * 100
  
  // Calculate completed questions using local state
  const completedQuestions = assignment.questions.filter((q) => {
    const attempts = questionAttempts[q.id] || q.attempts || []
    return attempts.length > 0 && attempts[0].isCorrect
  }).length

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 relative">
      {/* Radial Progress Ring - Top Right, Below Nav */}
      <div className="fixed top-20 right-4 z-50">
        <RadialProgress
          value={completedQuestions}
          max={assignment.questions.length}
          size={64}
        />
      </div>
      
      <div className="mb-6">
        <div className="mb-4 pr-20">
          <h1 className="text-2xl font-bold leading-tight break-words">{assignment.title}</h1>
        </div>
        <div className="mb-2 text-sm text-gray-600">
          <span>
            Question {currentIndex + 1} of {assignment.questions.length}
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-gray-200">
          <div
            className="h-2 rounded-full bg-primary transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>


      <div className="grid gap-4 md:grid-cols-2 md:items-start">
        {/* Question Card */}
        <Card className="h-full">
          <CardHeader>
            <CardTitle className="text-lg [&_.katex]:text-inherit">
              <LaTeXRenderer content={question.prompt} />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {question.type === 'MCQ' && question.choices && (
              <RadioGroup value={response} onValueChange={setResponse} disabled={submitted}>
                {JSON.parse(question.choices).map((choice: string, idx: number) => (
                  <div key={idx} className="flex items-center space-x-2">
                    <RadioGroupItem value={choice} id={`choice-${idx}`} />
                    <Label htmlFor={`choice-${idx}`} className="cursor-pointer [&_.katex]:text-inherit">
                      <LaTeXRenderer content={choice} />
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            )}

            {(question.type === 'NUMERIC' || question.type === 'SHORT') && (
              <div className="space-y-2">
                <Label htmlFor="answer">Your Answer</Label>
                <Input
                  id="answer"
                  value={response}
                  onChange={(e) => setResponse(e.target.value)}
                  disabled={submitted}
                  placeholder={question.type === 'NUMERIC' ? 'Enter a number' : 'Enter your answer'}
                />
              </div>
            )}

            {/* Feedback based on policy */}
            {submitted && (assignment.feedbackPolicy || 'PRACTICE') === 'PRACTICE' && (
              <div
                className={`rounded-md p-3 ${
                  isCorrect ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
                }`}
              >
                {isCorrect ? (
                  <div>
                    <div className="font-medium">✓ Correct!</div>
                    <div className="mt-1 text-sm">Great job!</div>
                  </div>
                ) : (
                  <div>
                    <div className="font-medium">✗ Incorrect</div>
                    <div className="mt-1 text-sm">Please review and try again.</div>
                  </div>
                )}
              </div>
            )}

            {submitted && assignment.feedbackPolicy === 'GRADE' && (
              <div className="rounded-md p-3 bg-blue-50 text-blue-800">
                <div className="font-medium">
                  {isCorrect ? '✓ Submitted' : '✗ Submitted'}
                </div>
                <div className="mt-1 text-sm">
                  Feedback will be available after the due date.
                </div>
              </div>
            )}

            <div className="flex gap-2">
              {!submitted ? (
                <Button onClick={handleSubmit} disabled={!response.trim() || loading} className="flex-1">
                  {loading ? 'Submitting...' : 'Submit'}
                </Button>
              ) : isCorrect ? (
                <Button onClick={handleNext} className="flex-1">
                  {currentIndex === assignment.questions.length - 1 ? 'Finish' : 'Next Question'}
                </Button>
              ) : (
                <Button onClick={handleRetry} className="flex-1" variant="outline">
                  Retry
                </Button>
              )}

              {currentIndex > 0 && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setCurrentIndex(currentIndex - 1)
                  }}
                >
                  Previous
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Workspace/Scratch Area */}
        <Card className="h-full">
          <CardHeader>
            <CardTitle className="text-lg">Workspace</CardTitle>
          </CardHeader>
          <CardContent>
            <DrawingCanvas 
              width={800}
              height={400}
              disabled={submitted}
              className="w-full"
            />
            <div className="mt-2 text-xs text-gray-500">
              Draw diagrams or sketches. This workspace is for your use only and won't be submitted.
            </div>
          </CardContent>
        </Card>
      </div>

    </main>
  )
}

