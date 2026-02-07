/**
 * AnswerKey Validator
 * 
 * Validates and automatically fixes incorrect answerKeys before students see questions.
 * Uses AI to verify that answerKeys are correct for their corresponding questions.
 */

import { callAI } from './service'

export interface QuestionWithAnswerKey {
  prompt: string
  answerKey: any
  type?: string
  choices?: string[] | null
  skillName?: string
}

export interface ValidationResult {
  isValid: boolean
  correctedAnswerKey?: any
  reasoning?: string
}

/**
 * Validates a single question's answerKey using AI
 */
export async function validateAnswerKey(
  question: QuestionWithAnswerKey
): Promise<ValidationResult> {
  try {
    const { prompt, answerKey, type, choices, skillName } = question

    // Build the validation prompt
    let validationPrompt = `You are validating a practice question's answer key. Determine if the answer key is correct for the given question.

Question: "${prompt}"
Question Type: ${type || 'UNKNOWN'}
Current Answer Key: ${JSON.stringify(answerKey)}
${choices ? `Choices: ${JSON.stringify(choices)}` : ''}
${skillName ? `Skill: ${skillName}` : ''}

Analyze the question and answer key carefully. For math problems, verify the calculation is correct. For multiple-choice, ensure the answer key points to the correct choice. For short answer, ensure the answer key matches the expected response format.

Return a JSON object with:
- "isValid": boolean (true if the answer key is correct)
- "correctedAnswerKey": object (if invalid, provide the correct answerKey in the SAME format as the current one)
- "reasoning": string (brief explanation of why it's valid or what was wrong)

IMPORTANT: The correctedAnswerKey MUST use the exact same structure as the current answer key:
- For MCQ: {"correctOptionId": "option-id"}
- For NUMERIC: {"numeric": {"value": number, "tolerance": number}}
- For SHORT_ANSWER: {"expectedAnswers": ["answer1", "answer2"]}

Example:
{"isValid": false, "correctedAnswerKey": {"numeric": {"value": 0.75, "tolerance": 0.01}}, "reasoning": "The correct sum of 1/2 + 1/4 is 0.75."}`

    const response = await callAI<ValidationResult>(
      [{ role: 'user', content: validationPrompt }],
      {
        model: 'gpt-4o',
        temperature: 0.3, // Lower temperature for more consistent validation
        responseFormat: { type: 'json_object' },
        cacheKey: `answerkey-validate-${prompt.substring(0, 100)}-${JSON.stringify(answerKey)}`,
        cacheTTL: 86400, // Cache for 24 hours
      }
    )

    return response
  } catch (error) {
    console.error('Error validating answerKey:', error)
    // If validation fails, assume it's valid to avoid blocking practice
    return { isValid: true, reasoning: 'Validation error - assuming valid' }
  }
}

/**
 * Validates and fixes answerKeys for multiple questions
 * Returns the questions with corrected answerKeys if needed
 */
export async function validateAndFixAnswerKeys(
  questions: QuestionWithAnswerKey[]
): Promise<QuestionWithAnswerKey[]> {
  const validatedQuestions: QuestionWithAnswerKey[] = []
  const fixes: Array<{ index: number; oldKey: any; newKey: any }> = []

  // Validate all questions in parallel for efficiency
  const validationPromises = questions.map((q, index) =>
    validateAnswerKey(q).then((result) => ({ index, question: q, result }))
  )

  const validationResults = await Promise.all(validationPromises)

  // Apply fixes
  for (const { index, question, result } of validationResults) {
    if (result.isValid) {
      validatedQuestions.push(question)
    } else if (result.correctedAnswerKey) {
      // Fix the answerKey
      const fixedQuestion = {
        ...question,
        answerKey: result.correctedAnswerKey,
      }
      validatedQuestions.push(fixedQuestion)
      fixes.push({
        index,
        oldKey: question.answerKey,
        newKey: result.correctedAnswerKey,
      })
      console.log(
        `[AnswerKey Validator] Fixed answerKey for question ${index + 1}:`,
        {
          prompt: question.prompt.substring(0, 50) + '...',
          oldKey: question.answerKey,
          newKey: result.correctedAnswerKey,
          reasoning: result.reasoning,
        }
      )
    } else {
      // If validation failed but no correction provided, keep original
      validatedQuestions.push(question)
    }
  }

  if (fixes.length > 0) {
    console.log(
      `[AnswerKey Validator] Fixed ${fixes.length} out of ${questions.length} answerKeys`
    )
  }

  return validatedQuestions
}

/**
 * Validates a single answerKey and returns the corrected version if needed
 * This is a convenience function for single-question validation
 */
export async function validateAndFixSingleAnswerKey(
  question: QuestionWithAnswerKey
): Promise<{ question: QuestionWithAnswerKey; wasFixed: boolean }> {
  const result = await validateAnswerKey(question)
  
  if (result.isValid || !result.correctedAnswerKey) {
    return { question, wasFixed: false }
  }

  const fixedQuestion = {
    ...question,
    answerKey: result.correctedAnswerKey,
  }

  console.log('[AnswerKey Validator] Fixed answerKey:', {
    prompt: question.prompt.substring(0, 50) + '...',
    oldKey: question.answerKey,
    newKey: result.correctedAnswerKey,
    reasoning: result.reasoning,
  })

  return { question: fixedQuestion, wasFixed: true }
}

