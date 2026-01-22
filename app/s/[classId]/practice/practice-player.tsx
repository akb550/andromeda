'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { RadialProgress } from '@/components/ui/radial-progress'
import { DrawingCanvas } from '@/components/ui/drawing-canvas'
import { Bot } from 'lucide-react'
import Link from 'next/link'

interface PracticeItem {
  id: string
  questionPrompt: string
  answerKey: string
  skill: {
    id: string
    name: string
  }
  choices?: string | null
  type?: string
}

interface PracticeSet {
  id: string
  items: PracticeItem[]
}

export function PracticePlayer({
  practiceSet,
  userId,
  classId,
  isInfinite = false,
}: {
  practiceSet: PracticeSet
  userId: string
  classId: string
  isInfinite?: boolean
}) {
  const router = useRouter()
  const [currentIndex, setCurrentIndex] = useState(0)
  const [response, setResponse] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [completedCount, setCompletedCount] = useState(0)
  const [itemAttempts, setItemAttempts] = useState<Record<string, { response: string; isCorrect: boolean }>>({})

  const item = practiceSet.items[currentIndex]
  if (!item) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8">
        <Card>
          <CardContent>
            <p>Question not found.</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  const answerKey = JSON.parse(item.answerKey)
  const previousAttempt = itemAttempts[item.id]

  // Initialize state from previous attempt if it exists
  useEffect(() => {
    if (previousAttempt) {
      try {
        const parsedResponse = JSON.parse(previousAttempt.response)
        setResponse(typeof parsedResponse === 'object' && parsedResponse.value ? parsedResponse.value : previousAttempt.response)
      } catch {
        setResponse(previousAttempt.response)
      }
      setIsCorrect(previousAttempt.isCorrect)
      setSubmitted(true)
    } else {
      setResponse('')
      setIsCorrect(null)
      setSubmitted(false)
    }
  }, [item.id, previousAttempt])

  // Determine question type from answerKey or item type
  const questionType = item.type || (answerKey.type === 'numeric' ? 'NUMERIC' : 
    answerKey.type === 'multiple-choice' ? 'MCQ' : 
    answerKey.type === 'ordered-pair' ? 'NUMERIC' : 'SHORT')
  const choices = item.choices ? (typeof item.choices === 'string' ? JSON.parse(item.choices) : item.choices) : null

  const checkAnswer = (userResponse: string): boolean => {
    if (answerKey.type === 'numeric') {
      return Math.abs(parseFloat(userResponse) - answerKey.value) < 0.01
    }
    if (answerKey.type === 'ordered-pair') {
      const parts = userResponse.split(',').map((s: string) => s.trim())
      if (parts.length !== 2) return false
      const x = parseFloat(parts[0])
      const y = parseFloat(parts[1])
      return (
        Math.abs(x - answerKey.value.x) < 0.01 &&
        Math.abs(y - answerKey.value.y) < 0.01
      )
    }
    if (answerKey.type === 'expression') {
      return userResponse.toLowerCase().replace(/\s+/g, '') === answerKey.value.toLowerCase().replace(/\s+/g, '')
    }
    if (answerKey.type === 'multiple-choice' && Array.isArray(answerKey.value)) {
      return answerKey.value.includes(userResponse)
    }
    return userResponse.trim().toLowerCase() === answerKey.value.toLowerCase()
  }

  const handleSubmit = async () => {
    if (!response.trim()) return

    setLoading(true)
    const correct = checkAnswer(response)
    setIsCorrect(correct)
    setSubmitted(true)

    // Update local attempts state
    setItemAttempts((prev) => ({
      ...prev,
      [item.id]: {
        response: JSON.stringify({ value: response }),
        isCorrect: correct,
      },
    }))

    if (correct) {
      setCompletedCount(prev => prev + 1)
    }

      // Mark set as done if last question
    if (currentIndex === practiceSet.items.length - 1) {
      if (isInfinite) {
          // If infinite, we might want to just show a "continue?" or "done?" dialog, 
          // or fetch more questions. For now, let's treat it as a completed set 
          // but with a different success message or option to restart/continue.
          setCompleted(true)
      } else {
        try {
            await fetch('/api/personalized-sets/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                setId: practiceSet.id,
            }),
            })
            setTimeout(() => {
            setCompleted(true)
            }, 2000)
        } catch (err) {
            console.error('Complete error:', err)
        }
      }
    }

    setLoading(false)
  }

  const handleNext = () => {
    if (currentIndex < practiceSet.items.length - 1) {
      setCurrentIndex(currentIndex + 1)
    } else {
      router.push(`/s/${classId}/home`)
    }
  }

  const handleRetry = () => {
    setResponse('')
    setSubmitted(false)
    setIsCorrect(null)
    // Remove attempt from local state so it can be retried
    setItemAttempts((prev) => {
      const newAttempts = { ...prev }
      delete newAttempts[item.id]
      return newAttempts
    })
  }

  if (completed) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle>{isInfinite ? 'Session Complete' : 'Practice Complete!'}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4">
                {isInfinite 
                    ? `You completed ${completedCount} questions in this session.` 
                    : 'Great job completing your personalized practice.'}
            </p>
            <Button onClick={() => router.push(`/s/${classId}/home`)}>
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  const progress = ((currentIndex + 1) / practiceSet.items.length) * 100

  // Calculate completed questions (those with correct attempts)
  const completedQuestions = practiceSet.items.filter((i) => {
    const attempt = itemAttempts[i.id]
    return attempt && attempt.isCorrect
  }).length

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 relative">
      {/* Radial Progress Ring - Top Right, Below Nav */}
      <div className="fixed top-20 right-4 z-50">
        <RadialProgress
          value={completedQuestions}
          max={practiceSet.items.length}
          size={64}
        />
      </div>

      <div className="mb-6">
        <div className="mb-4 pr-20">
          <h1 className="text-2xl font-bold leading-tight break-words">
              {isInfinite ? 'Custom Practice' : 'Personalized Practice'}
          </h1>
        </div>
        <div className="mb-2 text-sm text-gray-600">
          <span>
            Question {currentIndex + 1} of {practiceSet.items.length}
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
            <div className="mb-2 text-sm text-gray-600">Skill: {item.skill.name}</div>
            <CardTitle className="text-lg">{item.questionPrompt}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {questionType === 'MCQ' && choices && (
              <RadioGroup value={response} onValueChange={setResponse} disabled={submitted}>
                {choices.map((choice: string, idx: number) => (
                  <div key={idx} className="flex items-center space-x-2">
                    <RadioGroupItem value={choice} id={`choice-${idx}`} />
                    <Label htmlFor={`choice-${idx}`} className="cursor-pointer">
                      {choice}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            )}

            {(questionType === 'NUMERIC' || questionType === 'SHORT') && (
              <div className="space-y-2">
                <Label htmlFor="answer">Your Answer</Label>
                <Input
                  id="answer"
                  value={response}
                  onChange={(e) => setResponse(e.target.value)}
                  disabled={submitted}
                  placeholder={questionType === 'NUMERIC' ? 'Enter a number' : 'Enter your answer'}
                />
              </div>
            )}

            {/* Feedback */}
            {submitted && (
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

            <div className="flex gap-2">
              {!submitted ? (
                <Button onClick={handleSubmit} disabled={!response.trim() || loading} className="flex-1">
                  {loading ? 'Submitting...' : 'Submit'}
                </Button>
              ) : isCorrect ? (
                <Button onClick={handleNext} className="flex-1">
                  {currentIndex === practiceSet.items.length - 1 ? 'Finish' : 'Next Question'}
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
      
      {/* AI Assistant Button */}
      {item && (
        <div className="fixed bottom-6 right-6 z-40">
          <Link href={`/s/${classId}/teaching-assistant`}>
            <Button
              size="icon"
              className="h-14 w-14 rounded-full shadow-lg"
              aria-label="Open Teaching Assistant"
            >
              <Bot className="h-6 w-6" />
            </Button>
          </Link>
        </div>
      )}
    </main>
  )
}
