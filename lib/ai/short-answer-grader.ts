/**
 * AI-powered grading for short answer questions.
 * AI is the single source of truth - we never show correct/incorrect without AI reaching
 * a conclusion. The answer key is context for the AI but we never short-circuit.
 */

import { callAI } from './service'

const MATH_SUBJECTS = [
  'algebra',
  'geometry',
  'mathematics',
  'math',
  'trigonometry',
  'calculus',
  'precalculus',
  'pre-algebra',
  'statistics',
]

export function isMathSubject(subject: string | null | undefined): boolean {
  if (!subject) return false
  const normalized = subject.toLowerCase().trim()
  return MATH_SUBJECTS.some((m) => normalized.includes(m) || normalized === m)
}

export interface ShortAnswerGradeResult {
  isCorrect: boolean
}

/**
 * Uses AI to determine if a student's short answer correctly answers the question.
 * AI must reach its own conclusion every time - never short-circuit based on answer key match.
 * The answer key is reference context; AI verifies correctness independently.
 */
export async function gradeShortAnswerWithAI(
  prompt: string,
  userAnswer: string,
  currentAnswerKey: unknown,
  subject?: string | null
): Promise<ShortAnswerGradeResult> {
  try {
    const expectedFromKey = getExpectedFromAnswerKey(currentAnswerKey)
    const gradingPrompt = `You are grading a short answer question. You MUST reach your own conclusion about whether the student's answer is correct. Do not blindly accept or reject based on the answer key alone - verify the correctness yourself.

Question: "${prompt}"
${expectedFromKey ? `Answer key suggests: ${expectedFromKey}` : 'No answer key provided.'}
Student's answer: "${userAnswer}"

You must fact-check: Even if the student's answer is similar to the answer key, or different from it, independently verify whether it correctly answers the question.
- For math: equivalent forms are correct (e.g., "5" = "2+3", "x=5" = "5"); verify the math is right
- For other subjects: semantic equivalence (same meaning, different wording)
- Reject clearly wrong or irrelevant answers

Return ONLY a JSON object: {"isCorrect": true} or {"isCorrect": false}`

    const result = await callAI<ShortAnswerGradeResult>(
      [{ role: 'user', content: gradingPrompt }],
      {
        model: 'gpt-4o-mini',
        temperature: 0.1,
        responseFormat: { type: 'json_object' },
        // Don't cache - each student answer is unique
      }
    )

    return result
  } catch (error) {
    console.error('AI short answer grading error:', error)
    // Never show correct/incorrect without AI - throw so caller can return error and ask user to retry
    throw error
  }
}

function getExpectedFromAnswerKey(key: unknown): string | null {
  if (!key || typeof key !== 'object') return null
  const k = key as Record<string, unknown>
  if (k.value !== undefined) return String(k.value)
  if (Array.isArray(k.expectedAnswers) && k.expectedAnswers.length > 0) {
    return (k.expectedAnswers as string[]).join(', ')
  }
  return null
}
