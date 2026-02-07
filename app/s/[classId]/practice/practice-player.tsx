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
import { PracticeSummary } from './practice-summary'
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

interface PracticeSet {
  id: string
  items: PracticeItem[]
}

export function PracticePlayer({
  practiceSet,
  userId,
  classId,
  sessionId,
  isInfinite = false,
}: {
  practiceSet: PracticeSet
  userId: string
  classId: string
  sessionId?: string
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
  // Track answerKeys per question (for fixing on-the-fly)
  const [answerKeys, setAnswerKeys] = useState<Record<string, any>>({})

  // Update URL with sessionId if we have one but it's not in the URL
  useEffect(() => {
    if (sessionId && typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      if (!url.searchParams.has('sessionId')) {
        url.searchParams.set('sessionId', sessionId)
        window.history.replaceState({}, '', url.toString())
      }
    }
  }, [sessionId])

  // Load progress from localStorage on mount
  useEffect(() => {
    if (sessionId) {
      const savedProgress = localStorage.getItem(`practice-progress-${sessionId}`)
      if (savedProgress) {
        try {
          const progress = JSON.parse(savedProgress)
          setCurrentIndex(progress.currentIndex || 0)
          setItemAttempts(progress.itemAttempts || {})
          setCompletedCount(progress.completedCount || 0)
        } catch (error) {
          console.error('Error loading saved progress:', error)
        }
      }
    }
  }, [sessionId])

  // Save progress to localStorage whenever it changes
  useEffect(() => {
    if (sessionId) {
      const progress = {
        currentIndex,
        itemAttempts,
        completedCount,
      }
      localStorage.setItem(`practice-progress-${sessionId}`, JSON.stringify(progress))
    }
  }, [currentIndex, itemAttempts, completedCount, sessionId])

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

  // Parse answerKey for THIS specific question (use cached fixed version if available)
  let answerKey: any
  try {
    // Check if we have a fixed answerKey in state
    if (answerKeys[item.id]) {
      answerKey = answerKeys[item.id]
      console.log('Using cached/fixed answerKey for question:', {
        questionId: item.id,
        answerKey,
      })
    } else {
      // Always parse fresh from the item's answerKey string
      const parsed = typeof item.answerKey === 'string' 
        ? JSON.parse(item.answerKey) 
        : item.answerKey
      
      // Validate the parsed answerKey structure
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Invalid answerKey structure')
      }
      
      answerKey = parsed
      
      // Cache it in state
      setAnswerKeys((prev) => ({
        ...prev,
        [item.id]: parsed,
      }))
      
      // Log the answerKey for this specific question
      console.log('Parsed answerKey for question:', {
        questionId: item.id,
        questionPrompt: item.questionPrompt.substring(0, 50) + '...',
        answerKey,
        answerKeyType: answerKey.type,
        answerKeyValue: answerKey.value,
        answerKeyValueType: typeof answerKey.value,
      })
    }
  } catch (error) {
    console.error('Error parsing answerKey for question:', {
      questionId: item.id,
      error,
      answerKeyString: item.answerKey,
      answerKeyType: typeof item.answerKey,
    })
    // Fallback: try to handle as plain string
    answerKey = { type: 'short', value: item.answerKey }
    setAnswerKeys((prev) => ({
      ...prev,
      [item.id]: answerKey,
    }))
  }
  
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
    return checkAnswerWithKey(userResponse, answerKey)
  }

  const checkAnswerWithKey = (userResponse: string, keyToCheck: any): boolean => {
    if (!keyToCheck || !keyToCheck.type || keyToCheck.value === undefined || keyToCheck.value === null) {
      console.error('Invalid answerKey format:', keyToCheck)
      return false
    }
    
    // Clean the user response
    const cleanedResponse = userResponse.trim()
    
    if (keyToCheck.type === 'numeric') {
      // Handle numeric answers with better parsing
      // Remove any non-numeric characters except decimal point, minus sign, and spaces
      const cleanedNumeric = cleanedResponse.replace(/[^\d.\-\s]/g, '').trim()
      const userNum = parseFloat(cleanedNumeric)
      
      // Parse expected value - handle both number and string formats
      let expectedNum: number
      if (typeof keyToCheck.value === 'number') {
        expectedNum = keyToCheck.value
      } else if (typeof keyToCheck.value === 'string') {
        expectedNum = parseFloat(keyToCheck.value)
      } else {
        expectedNum = parseFloat(String(keyToCheck.value))
      }
      
      // Check if both are valid numbers
      if (isNaN(userNum) || isNaN(expectedNum)) {
        console.warn('Invalid numeric values:', { 
          userResponse: cleanedResponse,
          cleanedNumeric,
        userNum, 
        expectedNum, 
        answerKeyValue: keyToCheck.value,
        answerKeyValueType: typeof keyToCheck.value,
        })
        return false
      }
      
      // Use appropriate tolerance for floating point comparison
      // For integers, use smaller tolerance; for decimals, use larger tolerance
      const isInteger = expectedNum % 1 === 0 && userNum % 1 === 0
      const tolerance = isInteger ? 0.001 : Math.max(0.01, Math.abs(expectedNum) * 0.001)
      
      const difference = Math.abs(userNum - expectedNum)
      const isCorrect = difference < tolerance
      
      // Debug logging for numeric answers (always log for debugging)
      console.log('Numeric answer check:', {
        questionId: item.id,
        userResponse: cleanedResponse,
        cleanedNumeric,
        userNum,
        expectedNum,
        difference,
        tolerance,
        isCorrect,
        answerKeyValue: keyToCheck.value,
        answerKeyValueType: typeof keyToCheck.value,
      })
      
      return isCorrect
    }
    
    if (keyToCheck.type === 'ordered-pair') {
      // Handle ordered pairs (x, y) format
      const parts = cleanedResponse.split(',').map((s: string) => s.trim())
      if (parts.length !== 2) {
        console.warn('Invalid ordered pair format:', cleanedResponse)
        return false
      }
      
      const x = parseFloat(parts[0])
      const y = parseFloat(parts[1])
      
      if (isNaN(x) || isNaN(y)) {
        console.warn('Invalid ordered pair values:', { x, y, userResponse: cleanedResponse })
        return false
      }
      
      const expectedX = typeof keyToCheck.value.x === 'number' 
        ? keyToCheck.value.x 
        : parseFloat(String(keyToCheck.value.x))
      const expectedY = typeof keyToCheck.value.y === 'number' 
        ? keyToCheck.value.y 
        : parseFloat(String(keyToCheck.value.y))
      
      const tolerance = 0.01
      const isCorrect = (
        Math.abs(x - expectedX) < tolerance &&
        Math.abs(y - expectedY) < tolerance
      )
      
      if (!isCorrect) {
        console.log('Ordered pair check:', {
          userResponse: cleanedResponse,
          userX: x,
          userY: y,
          expectedX,
          expectedY,
          answerKey: keyToCheck,
        })
      }
      
      return isCorrect
    }
    
    if (keyToCheck.type === 'expression') {
      // Handle expression matching (normalize whitespace and case)
      const normalizedUser = cleanedResponse.toLowerCase().replace(/\s+/g, '')
      const normalizedExpected = String(keyToCheck.value).toLowerCase().replace(/\s+/g, '')
      return normalizedUser === normalizedExpected
    }
    if (keyToCheck.type === 'multiple-choice') {
      if (!choices || !Array.isArray(choices)) {
        // Fallback: direct comparison if no choices array
        if (Array.isArray(keyToCheck.value)) {
          return keyToCheck.value.includes(userResponse)
        }
        return userResponse.trim().toLowerCase() === String(keyToCheck.value).toLowerCase()
      }

      // Handle different answer key formats
      if (Array.isArray(keyToCheck.value)) {
        // Case 1: Array of indices [0, 1, 2, 3]
        if (keyToCheck.value.every((v: any) => typeof v === 'number')) {
          const correctChoices = keyToCheck.value.map((idx: number) => choices[idx])
          return correctChoices.includes(userResponse)
        }
        
        // Case 2: Array of letters ["A", "B", "C", "D"]
        if (keyToCheck.value.every((v: any) => typeof v === 'string' && /^[A-Z]$/i.test(v))) {
          const correctChoices = keyToCheck.value.map((letter: string) => {
            const idx = letter.toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0)
            return choices[idx]
          })
          return correctChoices.includes(userResponse)
        }
        
        // Case 3: Array of full choice text strings
        return keyToCheck.value.includes(userResponse)
      }
      
      // Case 4: Single value (could be index, letter, or text)
      if (typeof keyToCheck.value === 'number') {
        // Index
        return choices[keyToCheck.value] === userResponse
      }
      if (typeof keyToCheck.value === 'string' && /^[A-Z]$/i.test(keyToCheck.value)) {
        // Letter
        const idx = keyToCheck.value.toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0)
        return choices[idx] === userResponse
      }
      // Direct text comparison
      return userResponse.trim().toLowerCase() === String(keyToCheck.value).toLowerCase()
    }
    return userResponse.trim().toLowerCase() === String(keyToCheck.value).toLowerCase()
  }

  const handleSubmit = async () => {
    if (!response.trim()) return

    setLoading(true)
    
    // Validate and fix answerKey RIGHT BEFORE checking the answer
    console.log('[Practice Player] Validating answerKey before checking answer...')
    let currentAnswerKey = answerKey
    let answerKeyWasFixed = false
    
    try {
      const { validateAndFixSingleAnswerKey } = await import('@/lib/ai/answerkey-validator')
      
      const validationResult = await validateAndFixSingleAnswerKey({
        prompt: item.questionPrompt,
        answerKey: currentAnswerKey,
        type: questionType,
        choices: choices || null,
        skillName: item.skill.name,
      })
      
      if (validationResult.wasFixed && validationResult.question.answerKey) {
        // AnswerKey was wrong - update it immediately
        currentAnswerKey = validationResult.question.answerKey
        answerKeyWasFixed = true
        
        console.log('[Practice Player] AnswerKey was incorrect and has been fixed:', {
          questionId: item.id,
          oldAnswerKey: answerKey,
          newAnswerKey: currentAnswerKey,
        })
        
        // Update state with the fixed answerKey
        setAnswerKeys((prev) => ({
          ...prev,
          [item.id]: currentAnswerKey,
        }))
        
        // Update the practice set item with the fixed answerKey
        item.answerKey = JSON.stringify(currentAnswerKey)
        
        // Update in database if we have a sessionId
        if (sessionId) {
          try {
            await fetch('/api/practice/fix-answerkey', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                sessionId,
                questionId: item.id,
                correctedAnswerKey: currentAnswerKey,
              }),
            }).catch((err) => {
              console.error('Error updating answerKey in database:', err)
            })
          } catch (err) {
            console.error('Error calling fix-answerkey API:', err)
          }
        }
      }
    } catch (error) {
      console.error('[Practice Player] Error validating answerKey:', error)
      // Continue with original answerKey if validation fails
    }
    
    // Always log answer checking for debugging
    console.log('Answer Check:', {
      questionId: item.id,
      questionType,
      userResponse: response,
      answerKey: currentAnswerKey,
      answerKeyType: currentAnswerKey.type,
      answerKeyValue: currentAnswerKey.value,
      answerKeyValueType: typeof currentAnswerKey.value,
      answerKeyWasFixed,
      ...(questionType === 'MCQ' && { choices }),
    })
    
    // Check answer against the (potentially fixed) answerKey
    // Use currentAnswerKey for checking
    const correct = checkAnswerWithKey(response, currentAnswerKey)
    
    console.log('Answer Check Result:', {
      questionId: item.id,
      isCorrect: correct,
      userResponse: response,
      expectedAnswer: answerKey.value,
    })
    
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
      // If infinite practice, mark session as completed
      if (isInfinite && sessionId) {
        // Update session status in database
        fetch('/api/practice/session/complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        }).catch(console.error)
        
        // Clear localStorage
        localStorage.removeItem(`practice-progress-${sessionId}`)
      }
      router.push(`/s/${classId}/dashboard`)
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
      <PracticeSummary
        practiceSet={practiceSet}
        itemAttempts={itemAttempts}
        classId={classId}
        isInfinite={isInfinite}
      />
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
            <CardTitle className="text-lg [&_.katex]:text-inherit">
              <LaTeXRenderer content={item.questionPrompt} />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {questionType === 'MCQ' && choices && (
              <RadioGroup value={response} onValueChange={setResponse} disabled={submitted}>
                {choices.map((choice: string, idx: number) => (
                  <div key={idx} className="flex items-center space-x-2">
                    <RadioGroupItem value={choice} id={`choice-${idx}`} />
                    <Label htmlFor={`choice-${idx}`} className="cursor-pointer [&_.katex]:text-inherit">
                      <LaTeXRenderer content={choice} />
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
