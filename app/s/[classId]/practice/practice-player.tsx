'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { BrainProgress } from '@/components/brain-progress'

interface PracticeItem {
  id: string
  questionPrompt: string
  answerKey: string
  skill: {
    name: string
  }
}

interface PracticeSet {
  id: string
  items: PracticeItem[]
}

export function PracticePlayer({
  practiceSet,
  userId,
  classId,
}: {
  practiceSet: PracticeSet
  userId: string
  classId: string
}) {
  const router = useRouter()
  const [currentIndex, setCurrentIndex] = useState(0)
  const [response, setResponse] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [completedCount, setCompletedCount] = useState(0)

  const item = practiceSet.items[currentIndex]
  const answerKey = JSON.parse(item.answerKey)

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
    return userResponse.trim().toLowerCase() === answerKey.value.toLowerCase()
  }

  const handleSubmit = async () => {
    if (!response.trim()) return

    setLoading(true)
    const correct = checkAnswer(response)
    setIsCorrect(correct)
    setSubmitted(true)
    
    if (correct) {
      setCompletedCount(prev => prev + 1)
    }

    // Mark set as done if last question
    if (currentIndex === practiceSet.items.length - 1) {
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

    setLoading(false)
  }

  const handleNext = () => {
    if (currentIndex < practiceSet.items.length - 1) {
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
            <CardTitle>Practice Complete!</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4">Great job completing your personalized practice.</p>
            <Button onClick={() => router.push(`/s/${classId}/home`)}>
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  const progress = ((currentIndex + 1) / practiceSet.items.length) * 100
  const status: 'not-started' | 'in-progress' | 'complete' = 
    currentIndex === 0 && !submitted ? 'not-started' : 
    currentIndex === practiceSet.items.length - 1 && submitted ? 'complete' : 
    'in-progress'

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 relative">
      {/* Brain Progress Indicator - Top Right Corner */}
      <BrainProgress
        current={currentIndex + (submitted ? 1 : 0)}
        total={practiceSet.items.length}
        status={status}
      />
      <div className="mb-6">
        <h1 className="mb-2 text-2xl font-bold">Personalized Practice</h1>
        <div className="mb-2 flex justify-between text-sm text-gray-600">
          <span>
            Question {currentIndex + 1} of {practiceSet.items.length}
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

      <Card>
        <CardHeader>
          <div className="mb-2 text-sm text-gray-600">Skill: {item.skill.name}</div>
          <CardTitle className="text-lg">{item.questionPrompt}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="answer">Your Answer</Label>
            <Input
              id="answer"
              value={response}
              onChange={(e) => setResponse(e.target.value)}
              disabled={submitted}
              placeholder="Enter your answer"
            />
          </div>

          {submitted && (
            <div
              className={`rounded-md p-3 ${
                isCorrect ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
              }`}
            >
              {isCorrect ? '✓ Correct!' : '✗ Incorrect. Keep practicing!'}
            </div>
          )}

          <div className="flex gap-2">
            {!submitted ? (
              <Button onClick={handleSubmit} disabled={!response.trim() || loading} className="flex-1">
                {loading ? 'Submitting...' : 'Submit'}
              </Button>
            ) : (
              <Button onClick={handleNext} className="flex-1">
                {currentIndex === practiceSet.items.length - 1 ? 'Finish' : 'Next Question'}
              </Button>
            )}

            {currentIndex > 0 && (
              <Button
                variant="outline"
                onClick={() => {
                  setCurrentIndex(currentIndex - 1)
                  setResponse('')
                  setSubmitted(false)
                  setIsCorrect(null)
                }}
              >
                Previous
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  )
}

