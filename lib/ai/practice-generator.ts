/**
 * AI-Powered Practice Question Generator
 * Generates context-aware, personalized practice questions with quality control
 */

import { prisma } from '../db'
import { callAI, generateCacheKey } from './service'
import { getPersonalizationProfile, type LearningStyle } from './learning-style-detector'
import { getWeakSkills } from '../performance-analytics'
import { generateQuestionFromTemplate } from '../question-templates'

export interface GeneratedQuestion {
  prompt: string
  type: 'MCQ' | 'NUMERIC' | 'SHORT'
  choices?: string[]
  answerKey: any
  difficulty: number
  skillId: string
  skillName: string
  explanation?: string
  commonMistakes?: string[]
}

export interface QuestionGenerationContext {
  skillId: string
  skillName: string
  skillDescription?: string
  subject: string
  difficulty: number
  learningStyle?: LearningStyle
  commonMistakes?: string[]
  recentQuestions?: string[] // Prompts of recently seen questions
  targetCount?: number
}

/**
 * Generate practice questions using AI
 */
export async function generatePracticeQuestions(
  context: QuestionGenerationContext
): Promise<GeneratedQuestion[]> {
  const { skillId, skillName, skillDescription, subject, difficulty, targetCount = 1 } = context

  // Check cache first
  const cacheKey = generateCacheKey('practice-question', {
    skillId,
    difficulty,
    learningStyle: context.learningStyle?.stepByStepPreference || 0.5,
  })

  const cached = await callAI<GeneratedQuestion[]>(
    [],
    {
      cacheKey,
      cacheTTL: 86400, // 24 hours
    }
  ).catch(() => null)

  if (cached && cached.length >= targetCount) {
    return cached.slice(0, targetCount)
  }

  // Build prompt for AI generation
  const learningStyleInfo = context.learningStyle
    ? `
Learning Style:
- Visual preference: ${(context.learningStyle.visualPreference * 100).toFixed(0)}%
- Step-by-step preference: ${(context.learningStyle.stepByStepPreference * 100).toFixed(0)}%
- Difficulty preference: ${context.learningStyle.difficultyPreference}
`
    : ''

  const commonMistakesInfo = context.commonMistakes && context.commonMistakes.length > 0
    ? `\nCommon mistakes to address: ${context.commonMistakes.join(', ')}`
    : ''

  const recentQuestionsInfo = context.recentQuestions && context.recentQuestions.length > 0
    ? `\n\nAvoid generating questions similar to these recent ones:\n${context.recentQuestions.slice(0, 5).map((q, i) => `${i + 1}. ${q.substring(0, 100)}...`).join('\n')}`
    : ''

  const prompt = `Generate ${targetCount} high-quality practice question${targetCount > 1 ? 's' : ''} for the skill: "${skillName}"

Subject: ${subject}
Difficulty Level: ${difficulty}/5
${skillDescription ? `Skill Description: ${skillDescription}` : ''}${learningStyleInfo}${commonMistakesInfo}${recentQuestionsInfo}

Requirements:
1. Questions should be appropriate for difficulty level ${difficulty}/5
2. Questions should test understanding, not just memorization
3. ${context.learningStyle?.stepByStepPreference && context.learningStyle.stepByStepPreference > 0.7
    ? 'Include step-by-step reasoning where applicable'
    : 'Questions can be more holistic'}
4. Avoid repetition with recent questions
5. Include answer key with correct answer
6. For MCQ: provide 4 plausible options with one clearly correct
7. For numeric: provide exact numeric answer
8. For short answer: provide key concepts that should be included

IMPORTANT: Return a JSON object with a "questions" property containing an array of ${targetCount} question object${targetCount > 1 ? 's' : ''}. Each question should have:
- prompt: The question text
- type: "MCQ", "NUMERIC", or "SHORT"
- choices: Array of choice strings (only for MCQ, e.g., ["Option 1 text", "Option 2 text", "Option 3 text", "Option 4 text"])
- answerKey: Object with type and value. For MCQ, use the FULL CHOICE TEXT (not letters or indices). Examples:
  * {type: "numeric", value: 42}
  * {type: "multiple-choice", value: ["Option 1 text"]} (use the exact text from the choices array)
  * {type: "short", value: "expected answer"}
- difficulty: ${difficulty}
- explanation: Brief explanation of the answer (optional)
- commonMistakes: Array of common mistakes students make (optional)

Example format: {"questions": [{"prompt": "What is 2+2?", "type": "MCQ", "choices": ["3", "4", "5", "6"], "answerKey": {"type": "multiple-choice", "value": ["4"]}, "difficulty": ${difficulty}}]}

CRITICAL: For multiple-choice questions, the answerKey.value must contain the EXACT text from the choices array, not letters like "A" or indices like 0.`

  try {
    const questions = await callAI<GeneratedQuestion[]>(
      [
        {
          role: 'system',
          content: 'You are an expert educational content creator. Generate high-quality, pedagogically sound practice questions. Output only valid JSON arrays.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      {
        model: 'gpt-4o',
        responseFormat: { type: 'json_object' },
        cacheKey,
        cacheTTL: 86400, // 24 hours
        maxTokens: 3000,
      }
    )

    // Handle both array and object with questions property
    let questionArray: GeneratedQuestion[] = []
    if (Array.isArray(questions)) {
      questionArray = questions
    } else if ((questions as any).questions) {
      questionArray = (questions as any).questions
    } else {
      // Try to extract array from object
      const keys = Object.keys(questions)
      if (keys.length > 0 && Array.isArray((questions as any)[keys[0]])) {
        questionArray = (questions as any)[keys[0]]
      }
    }

    // Validate and enhance questions
    const validatedQuestions = questionArray
      .slice(0, targetCount)
      .map((q) => ({
        ...q,
        skillId,
        skillName,
        difficulty: q.difficulty || difficulty,
        type: q.type || 'SHORT',
      }))
      .filter((q) => q.prompt && q.answerKey)

    // Fallback to template-based if AI fails
    if (validatedQuestions.length === 0) {
      return generateFallbackQuestions(context, targetCount)
    }

    return validatedQuestions
  } catch (error) {
    console.error('Error generating AI questions:', error)
    return generateFallbackQuestions(context, targetCount)
  }
}

/**
 * Generate questions for multiple skills
 */
export async function generatePracticeQuestionsForSkills(
  userId: string,
  classId: string,
  skillIds: string[],
  questionsPerSkill: number = 3
): Promise<GeneratedQuestion[]> {
  // Get learning style
  const learningStyle = await getPersonalizationProfile(userId, classId).catch(() => undefined)

  // Get skills and their performance
  const skills = await prisma.skill.findMany({
    where: { id: { in: skillIds } },
  })

  const weakSkills = await getWeakSkills(userId, classId)
  const weakSkillMap = new Map(weakSkills.map((ws) => [ws.skillId, ws]))

  // Get common mistakes for each skill
  const attempts = await prisma.attempt.findMany({
    where: {
      userId,
      question: { skillId: { in: skillIds } },
      assignment: { classId },
      isCorrect: false,
    },
    include: {
      question: {
        include: {
          skill: true,
        },
      },
    },
    take: 50,
  })

  const mistakesBySkill = new Map<string, string[]>()
  for (const attempt of attempts) {
    if (attempt.mistakeType) {
      const skillId = attempt.question.skillId
      if (!mistakesBySkill.has(skillId)) {
        mistakesBySkill.set(skillId, [])
      }
      mistakesBySkill.get(skillId)!.push(attempt.mistakeType)
    }
  }

  // Get recent questions to avoid repetition
  const recentItems = await prisma.personalizedSetItem.findMany({
    where: {
      personalizedSet: {
        userId,
        classId,
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: { questionPrompt: true },
  })

  const recentQuestions = recentItems.map((item) => item.questionPrompt)

  // Generate questions for each skill
  const allQuestions: GeneratedQuestion[] = []

  for (const skill of skills) {
    const weakSkill = weakSkillMap.get(skill.id)
    const difficulty = weakSkill
      ? Math.max(1, Math.min(5, Math.round(weakSkill.accuracy * 5)))
      : 3

    const context: QuestionGenerationContext = {
      skillId: skill.id,
      skillName: skill.name,
      skillDescription: skill.description || undefined,
      subject: skill.subject,
      difficulty,
      learningStyle,
      commonMistakes: mistakesBySkill.get(skill.id),
      recentQuestions,
      targetCount: questionsPerSkill,
    }

    const questions = await generatePracticeQuestions(context)
    allQuestions.push(...questions)
  }

  return allQuestions
}

/**
 * Fallback to template-based generation
 */
function generateFallbackQuestions(
  context: QuestionGenerationContext,
  count: number
): GeneratedQuestion[] {
  const questions: GeneratedQuestion[] = []

  for (let i = 0; i < count; i++) {
    const templateQuestion = generateQuestionFromTemplate(
      context.skillName,
      context.subject,
      context.difficulty
    )

    if (templateQuestion) {
      questions.push({
        prompt: templateQuestion.prompt,
        type: templateQuestion.choices ? 'MCQ' : 'SHORT',
        choices: templateQuestion.choices,
        answerKey: templateQuestion.answerKey,
        difficulty: context.difficulty,
        skillId: context.skillId,
        skillName: context.skillName,
      })
    }
  }

  return questions
}

/**
 * Validate question quality
 */
export function validateQuestionQuality(question: GeneratedQuestion): {
  isValid: boolean
  issues: string[]
} {
  const issues: string[] = []

  if (!question.prompt || question.prompt.length < 10) {
    issues.push('Question prompt is too short')
  }

  if (!question.answerKey) {
    issues.push('Missing answer key')
  }

  if (question.type === 'MCQ' && (!question.choices || question.choices.length < 2)) {
    issues.push('MCQ must have at least 2 choices')
  }

  if (question.difficulty < 1 || question.difficulty > 5) {
    issues.push('Difficulty must be between 1 and 5')
  }

  return {
    isValid: issues.length === 0,
    issues,
  }
}

