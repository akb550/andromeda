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
import { BrainProgress } from '@/components/brain-progress'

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
  const [showHint, setShowHint] = useState(false)

  const question = assignment.questions[currentIndex]
  const attempts = question?.attempts || []
  const hasPreviousAttempt = attempts.length > 0

  useEffect(() => {
    if (hasPreviousAttempt && attempts[0]) {
      setResponse(attempts[0].response)
      setIsCorrect(attempts[0].isCorrect)
      setSubmitted(true)
    }
  }, [question?.id, hasPreviousAttempt, attempts])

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
      setResponse('')
      setSubmitted(false)
      setIsCorrect(null)
    } else {
      router.push(`/s/${classId}/home`)
    }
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
  
  // Calculate completed questions
  const completedQuestions = assignment.questions.filter((q) => {
    const attempts = q.attempts || []
    return attempts.length > 0 && attempts[0].isCorrect
  }).length
  
  const status: 'not-started' | 'in-progress' | 'complete' = 
    completedQuestions === 0 ? 'not-started' : 
    completedQuestions === assignment.questions.length ? 'complete' : 
    'in-progress'

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 relative">
      {/* Brain Progress Indicator - Top Right Corner */}
      <BrainProgress
        current={completedQuestions}
        total={assignment.questions.length}
        status={status}
      />
      <div className="mb-6">
        <h1 className="mb-2 text-2xl font-bold">{assignment.title}</h1>
        <div className="mb-2 flex justify-between text-sm text-gray-600">
          <span>
            Question {currentIndex + 1} of {assignment.questions.length}
          </span>
          <span>{Math.round(progress)}% Complete</span>
        </div>
        <div className="h-2 w-full rounded-full bg-gray-200">
          <div
            className="h-2 rounded-full bg-primary transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Teaching Assistant Notice */}
      {hasActiveAttempts && (
        <Alert className="mb-4 border-yellow-200 bg-yellow-50">
          <AlertDescription>
            Teaching Assistant is disabled during active homework attempts. 
            {assignment.feedbackPolicy === 'PRACTICE' && ' You can get help with concepts after completing the assignment.'}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {/* Question Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{question.prompt}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {question.type === 'MCQ' && question.choices && (
              <RadioGroup value={response} onValueChange={setResponse} disabled={submitted}>
                {JSON.parse(question.choices).map((choice: string, idx: number) => (
                  <div key={idx} className="flex items-center space-x-2">
                    <RadioGroupItem value={choice} id={`choice-${idx}`} />
                    <Label htmlFor={`choice-${idx}`} className="cursor-pointer">
                      {choice}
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
                    {!showHint && (
                      <Button
                        variant="link"
                        className="mt-2 p-0 h-auto text-sm"
                        onClick={() => setShowHint(true)}
                      >
                        Show hint
                      </Button>
                    )}
                    {showHint && (
                      <div className="mt-2 text-sm italic">
                        Hint: Review the concept of {question.skill?.name || 'this topic'}.
                      </div>
                    )}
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
              ) : (
                <Button onClick={handleNext} className="flex-1">
                  {currentIndex === assignment.questions.length - 1 ? 'Finish' : 'Next Question'}
                </Button>
              )}

              {currentIndex > 0 && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setCurrentIndex(currentIndex - 1)
                    setResponse('')
                    setWorkspace('')
                    setSubmitted(false)
                    setIsCorrect(null)
                    setShowHint(false)
                  }}
                >
                  Previous
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Workspace/Scratch Area */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Workspace</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={workspace}
              onChange={(e) => setWorkspace(e.target.value)}
              placeholder="Use this space for scratch work, notes, or calculations..."
              className="min-h-[300px] font-mono text-sm"
              disabled={submitted}
            />
            <div className="mt-2 text-xs text-gray-500">
              This workspace is for your notes only and won't be submitted.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Teaching Assistant Link (disabled during active attempts) */}
      <div className="mt-4">
        {hasActiveAttempts ? (
          <Button variant="outline" disabled className="w-full">
            Teaching Assistant (Disabled during homework)
          </Button>
        ) : (
          <Link href={`/s/${classId}/office-hours`}>
            <Button variant="outline" className="w-full">
              Get Help from Teaching Assistant
            </Button>
          </Link>
        )}
      </div>
    </main>
  )
}

