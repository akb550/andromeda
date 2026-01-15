/**
 * Error Diagnosis System
 * Classifies student mistakes into categories for personalization and teacher insight
 */

export type MistakeType =
  | 'conceptual' // Fundamental misunderstanding of concept
  | 'procedural' // Wrong method/algorithm used
  | 'arithmetic' // Calculation error
  | 'misreading' // Misread problem/question
  | 'strategy-mismatch' // Used wrong approach
  | 'careless' // Simple oversight
  | 'unknown' // Unable to classify

export interface MistakeAnalysis {
  type: MistakeType
  confidence: number // 0-1
  explanation: string
  suggestedRemediation?: string
}

/**
 * Analyze a student's incorrect attempt to classify the mistake type
 */
export function diagnoseMistake(
  question: {
    type: string
    prompt: string
    answerKey: string
    skillId: string
    skill?: { name: string } | null
  },
  attempt: {
    response: string
    submittedAt: Date
  },
  previousAttempts?: Array<{
    response: string
    isCorrect: boolean
    submittedAt: Date
  }>
): MistakeAnalysis {
  try {
    const correctAnswer = JSON.parse(question.answerKey)
    const studentResponse = JSON.parse(attempt.response)

    // Determine answer format
    const correctValue = correctAnswer.value || correctAnswer
    const studentValue = studentResponse.value || studentResponse

    // Check if answer is close (arithmetic error)
    if (typeof correctValue === 'number' && typeof studentValue === 'number') {
      const difference = Math.abs(correctValue - studentValue)
      const percentError = Math.abs(difference / correctValue)

      if (percentError < 0.1 && difference > 0) {
        return {
          type: 'arithmetic',
          confidence: 0.8,
          explanation: 'Answer is close to correct value, likely a calculation error',
          suggestedRemediation: 'Review calculation steps carefully',
        }
      }

      // Check if student used wrong operation
      if (studentValue === correctValue * 2 || studentValue === correctValue / 2) {
        return {
          type: 'procedural',
          confidence: 0.7,
          explanation: 'Answer suggests wrong operation (multiplication vs division or vice versa)',
          suggestedRemediation: 'Review the correct procedure for this type of problem',
        }
      }
    }

    // Check if answer format is wrong (misreading)
    if (typeof correctValue !== typeof studentValue) {
      return {
        type: 'misreading',
        confidence: 0.75,
        explanation: 'Answer format doesn\'t match expected type',
        suggestedRemediation: 'Re-read the question carefully and check what type of answer is expected',
      }
    }

    // Check for common conceptual errors based on skill
    if (question.skill?.name) {
      const skillName = question.skill.name.toLowerCase()

      // Algebra-specific checks
      if (skillName.includes('equation') || skillName.includes('solve')) {
        if (studentValue === 0 || studentValue === 1) {
          return {
            type: 'conceptual',
            confidence: 0.7,
            explanation: 'Common misconception: defaulting to 0 or 1',
            suggestedRemediation: 'Review how to isolate variables in equations',
          }
        }
      }

      // Fraction-specific checks
      if (skillName.includes('fraction')) {
        if (typeof studentValue === 'string' && studentValue.includes('/')) {
          const parts = studentValue.split('/')
          if (parts.length === 2) {
            const num = parseFloat(parts[0])
            const den = parseFloat(parts[1])
            if (num === den) {
              return {
                type: 'conceptual',
                confidence: 0.8,
                explanation: 'May have simplified incorrectly or misunderstood fraction concepts',
                suggestedRemediation: 'Review fraction simplification and equivalence',
              }
            }
          }
        }
      }
    }

    // Check if student is repeating same mistake (strategy mismatch)
    if (previousAttempts && previousAttempts.length > 1) {
      const allIncorrect = previousAttempts.every((a) => !a.isCorrect)
      if (allIncorrect) {
        const responses = previousAttempts.map((a) => {
          try {
            const parsed = JSON.parse(a.response)
            return parsed.value || parsed
          } catch {
            return a.response
          }
        })

        // If all responses are similar, likely using wrong strategy
        const allSimilar = responses.every((r) => {
          return responses.some((other) => {
            if (typeof r === 'number' && typeof other === 'number') {
              return Math.abs(r - other) < 0.01
            }
            return r === other
          })
        })

        if (allSimilar) {
          return {
            type: 'strategy-mismatch',
            confidence: 0.75,
            explanation: 'Repeated similar incorrect answers suggest wrong approach',
            suggestedRemediation: 'Try a different strategy or method for this problem',
          }
        }
      }
    }

    // Default classification
    return {
      type: 'unknown',
      confidence: 0.5,
      explanation: 'Unable to classify mistake type',
      suggestedRemediation: 'Review the concept and try again',
    }
  } catch (error) {
    console.error('Error diagnosing mistake:', error)
    return {
      type: 'unknown',
      confidence: 0,
      explanation: 'Error analyzing mistake',
    }
  }
}

/**
 * Get top mistake types for a student
 */
export function getTopMistakeTypes(
  mistakes: Array<{ type: MistakeType; count: number }>
): Array<{ type: MistakeType; count: number; percentage: number }> {
  const total = mistakes.reduce((sum, m) => sum + m.count, 0)
  if (total === 0) return []

  return mistakes
    .map((m) => ({
      type: m.type,
      count: m.count,
      percentage: Math.round((m.count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
}

/**
 * Get human-readable mistake type name
 */
export function getMistakeTypeLabel(type: MistakeType): string {
  const labels: Record<MistakeType, string> = {
    conceptual: 'Conceptual Error',
    procedural: 'Procedural Error',
    arithmetic: 'Calculation Error',
    misreading: 'Misreading',
    'strategy-mismatch': 'Wrong Strategy',
    careless: 'Careless Error',
    unknown: 'Unknown',
  }
  return labels[type] || 'Unknown'
}

