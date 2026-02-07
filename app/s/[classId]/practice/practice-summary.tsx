'use client'

import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CheckCircle2, XCircle, BookOpen, TrendingUp } from 'lucide-react'
import { LaTeXRenderer } from '@/components/create-assignment/latex-renderer'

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

interface PracticeSummaryProps {
  practiceSet: {
    id: string
    items: PracticeItem[]
  }
  itemAttempts: Record<string, { response: string; isCorrect: boolean }>
  classId: string
  isInfinite?: boolean
}

export function PracticeSummary({
  practiceSet,
  itemAttempts,
  classId,
  isInfinite = false,
}: PracticeSummaryProps) {
  const router = useRouter()

  // Calculate statistics
  const totalQuestions = practiceSet.items.length
  const correctCount = Object.values(itemAttempts).filter((a) => a.isCorrect).length
  const incorrectCount = totalQuestions - correctCount
  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0

  // Get unique skills worked on
  const skillsWorked = new Map<string, { name: string; correct: number; total: number }>()
  practiceSet.items.forEach((item) => {
    const skillId = item.skill.id
    const skillName = item.skill.name
    if (!skillsWorked.has(skillId)) {
      skillsWorked.set(skillId, { name: skillName, correct: 0, total: 0 })
    }
    const skill = skillsWorked.get(skillId)!
    skill.total++
    const attempt = itemAttempts[item.id]
    if (attempt && attempt.isCorrect) {
      skill.correct++
    }
  })

  // Get incorrect questions with analysis
  const incorrectQuestions = practiceSet.items
    .map((item) => {
      const attempt = itemAttempts[item.id]
      if (attempt && !attempt.isCorrect) {
        let answerKey: any
        try {
          answerKey = JSON.parse(item.answerKey)
        } catch {
          answerKey = { type: 'short', value: item.answerKey }
        }

        let userResponse: string
        try {
          const parsed = JSON.parse(attempt.response)
          userResponse = typeof parsed === 'object' && parsed.value ? parsed.value : attempt.response
        } catch {
          userResponse = attempt.response
        }

        return {
          item,
          userResponse,
          expectedAnswer: answerKey.value,
          answerKeyType: answerKey.type,
          skill: item.skill,
        }
      }
      return null
    })
    .filter((q): q is NonNullable<typeof q> => q !== null)

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">
          {isInfinite ? 'Practice Session Complete!' : 'Practice Complete!'}
        </h1>
        <p className="text-muted-foreground">
          Great job completing your practice session. Here's your summary.
        </p>
      </div>

      {/* Overall Statistics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Overall Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center p-4 rounded-lg bg-muted">
              <div className="text-3xl font-bold">{totalQuestions}</div>
              <div className="text-sm text-muted-foreground">Total Questions</div>
            </div>
            <div className="text-center p-4 rounded-lg bg-green-50 dark:bg-green-950">
              <div className="text-3xl font-bold text-green-600 dark:text-green-400">
                {correctCount}
              </div>
              <div className="text-sm text-muted-foreground">Correct</div>
            </div>
            <div className="text-center p-4 rounded-lg bg-red-50 dark:bg-red-950">
              <div className="text-3xl font-bold text-red-600 dark:text-red-400">
                {incorrectCount}
              </div>
              <div className="text-sm text-muted-foreground">Incorrect</div>
            </div>
            <div className="text-center p-4 rounded-lg bg-primary/10">
              <div className="text-3xl font-bold text-primary">{accuracy}%</div>
              <div className="text-sm text-muted-foreground">Accuracy</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Skills Worked On */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Skills Practiced
          </CardTitle>
          <CardDescription>Skills you worked on in this session</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Array.from(skillsWorked.values()).map((skill) => {
              const skillAccuracy = skill.total > 0 ? Math.round((skill.correct / skill.total) * 100) : 0
              return (
                <div key={skill.name} className="flex items-center justify-between p-3 rounded-lg border">
                  <div className="flex-1">
                    <div className="font-medium">{skill.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {skill.correct}/{skill.total} correct
                    </div>
                  </div>
                  <Badge
                    variant={
                      skillAccuracy >= 80
                        ? 'default'
                        : skillAccuracy >= 60
                          ? 'secondary'
                          : 'destructive'
                    }
                  >
                    {skillAccuracy}%
                  </Badge>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* All Questions Review */}
      <Card>
        <CardHeader>
          <CardTitle>All Questions</CardTitle>
          <CardDescription>Review all questions from your practice session</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {practiceSet.items.map((item, index) => {
              const attempt = itemAttempts[item.id]
              const isCorrect = attempt?.isCorrect ?? false

              let answerKey: any
              try {
                answerKey = JSON.parse(item.answerKey)
              } catch {
                answerKey = { type: 'short', value: item.answerKey }
              }

              let userResponse: string = 'Not answered'
              if (attempt) {
                try {
                  const parsed = JSON.parse(attempt.response)
                  userResponse = typeof parsed === 'object' && parsed.value ? parsed.value : attempt.response
                } catch {
                  userResponse = attempt.response
                }
              }

              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-lg border-2 ${
                    isCorrect ? 'border-green-200 bg-green-50 dark:bg-green-950' : 'border-red-200 bg-red-50 dark:bg-red-950'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-1">
                      {isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-600" />
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          Question {index + 1}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {item.skill.name}
                        </Badge>
                      </div>
                      <div className="font-medium [&_.katex]:text-inherit"><LaTeXRenderer content={item.questionPrompt} /></div>
                      <div className="text-sm space-y-1">
                        <div>
                          <span className="text-muted-foreground">Your answer: </span>
                          <span className={isCorrect ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}>
                            {userResponse}
                          </span>
                        </div>
                        {!isCorrect && (
                          <div>
                            <span className="text-muted-foreground">Correct answer: </span>
                            <span className="text-green-700 dark:text-green-300 font-medium">
                              {typeof answerKey.value === 'object'
                                ? JSON.stringify(answerKey.value)
                                : String(answerKey.value)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Incorrect Questions Analysis */}
      {incorrectQuestions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Questions to Review</CardTitle>
            <CardDescription>
              These questions were answered incorrectly. Review them to improve your understanding.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {incorrectQuestions.map((q, index) => (
                <div key={q.item.id} className="p-4 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="destructive">Question {practiceSet.items.indexOf(q.item) + 1}</Badge>
                      <Badge variant="secondary">{q.skill.name}</Badge>
                    </div>
                    <div className="font-medium [&_.katex]:text-inherit"><LaTeXRenderer content={q.item.questionPrompt} /></div>
                    <div className="text-sm space-y-1">
                      <div>
                        <span className="text-muted-foreground">Your answer: </span>
                        <span className="text-red-700 dark:text-red-300 font-medium">{q.userResponse}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Correct answer: </span>
                        <span className="text-green-700 dark:text-green-300 font-medium">
                          {typeof q.expectedAnswer === 'object'
                            ? JSON.stringify(q.expectedAnswer)
                            : String(q.expectedAnswer)}
                        </span>
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        <strong>Why this might be wrong:</strong> The answer doesn't match the expected value.
                        {q.answerKeyType === 'numeric' && ' Make sure to check your calculations carefully.'}
                        {q.answerKeyType === 'multiple-choice' && ' Review the question and all options before selecting.'}
                        {q.answerKeyType === 'expression' && ' Check your algebraic manipulation and simplification.'}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action Buttons */}
      <div className="flex gap-4 justify-center">
        <Button
          onClick={() => router.push(`/s/${classId}/dashboard`)}
          size="lg"
          className="min-w-[200px]"
        >
          Go to Dashboard
        </Button>
        <Button
          onClick={() => router.push(`/s/${classId}/practice`)}
          variant="outline"
          size="lg"
          className="min-w-[200px]"
        >
          Practice Again
        </Button>
      </div>
    </main>
  )
}

