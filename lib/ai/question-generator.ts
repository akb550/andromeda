/**
 * AI-Powered Question Generator
 * Generates pedagogically sound, varied questions using OpenAI
 */

import { prisma } from '../db'
import { callAI } from './service'

export interface GeneratedQuestion {
  prompt: string
  type: 'SHORT' | 'MULTIPLE_CHOICE'
  choices?: string[] | null
  answerKey: { type: string; value: unknown }
  skillId: string
  difficulty: number
}

export interface GenerateQuestionsInput {
  skillId: string
  count: number
  difficulty?: number
  topicFocus?: string
  customPrompt?: string
}

/**
 * Generate questions for a skill using AI
 */
export async function generateQuestionsWithAI(
  input: GenerateQuestionsInput
): Promise<GeneratedQuestion[]> {
  const { skillId, count, difficulty = 3, topicFocus, customPrompt } = input

  const skill = await prisma.skill.findUnique({
    where: { id: skillId },
  })

  if (!skill) {
    throw new Error('Skill not found')
  }

  const difficultyLabel =
    difficulty <= 2 ? 'easy' : difficulty <= 4 ? 'medium' : 'hard'

  const systemPrompt = `You are an expert math educator. Generate ${count} unique, pedagogically sound practice questions for the skill "${skill.name}" (subject: ${skill.subject}).

Requirements:
- Each question must be different (vary numbers, wording, or approach)
- Difficulty: ${difficultyLabel} (1-5 scale, ${difficulty})
- Return valid JSON only, no markdown or extra text
- For SHORT type: answerKey has type "numeric", "expression", or "ordered-pair" with a "value" field
- For MULTIPLE_CHOICE: include "choices" array and answerKey with type "choice" and value as the correct choice index (0-based)
${topicFocus ? `- Focus on: ${topicFocus}` : ''}
${customPrompt ? `- Additional guidance: ${customPrompt}` : ''}

Output format (JSON array):
[
  {
    "prompt": "Question text...",
    "type": "SHORT" or "MULTIPLE_CHOICE",
    "choices": ["A", "B", "C", "D"] or null,
    "answerKey": { "type": "numeric"|"expression"|"ordered-pair"|"choice", "value": <answer> },
    "difficulty": ${difficulty}
  }
]`

  const response = await callAI<Record<string, unknown>>(
    [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Generate ${count} questions for "${skill.name}".`,
      },
    ],
    {
      model: 'gpt-4o-mini',
      temperature: 0.8,
      maxTokens: 4000,
      responseFormat: { type: 'json_object' },
    }
  )

  let questions: GeneratedQuestion[]
  const raw = response as { questions?: GeneratedQuestion[] } | GeneratedQuestion[]
  if (Array.isArray(raw)) {
    questions = raw
  } else if (raw && typeof raw === 'object' && 'questions' in raw && Array.isArray((raw as { questions: GeneratedQuestion[] }).questions)) {
    questions = (raw as { questions: GeneratedQuestion[] }).questions
  } else {
    throw new Error('Invalid response format from AI')
  }

  return questions.slice(0, count).map((q) => ({
    prompt: q.prompt,
    type: (q.type === 'MULTIPLE_CHOICE' ? 'MULTIPLE_CHOICE' : 'SHORT') as 'SHORT' | 'MULTIPLE_CHOICE',
    choices: q.choices ?? null,
    answerKey: q.answerKey,
    skillId,
    difficulty: q.difficulty ?? difficulty,
  }))
}
