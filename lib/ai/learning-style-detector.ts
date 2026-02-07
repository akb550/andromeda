/**
 * AI-Powered Learning Style Detection
 * Analyzes attempt patterns to detect learning preferences and styles
 */

import { prisma } from '../db'
import { callAI, generateCacheKey } from './service'

export interface LearningStyle {
  visualPreference: number // 0-1, preference for visual content
  textualPreference: number // 0-1, preference for textual explanations
  stepByStepPreference: number // 0-1, preference for step-by-step vs holistic
  difficultyPreference: number // 1-5, preferred difficulty level
  pacePreference: 'fast' | 'moderate' | 'slow' // Learning pace
  confidence: number // 0-1, confidence in detection
}

export interface AttemptPattern {
  totalAttempts: number
  averageResponseTime: number // seconds (estimated)
  accuracyByDifficulty: Map<number, { correct: number; total: number }>
  mistakePatterns: string[]
  improvementRate: number // Rate of improvement over time
  consistency: number // 0-1, how consistent performance is
  attempts: Array<{
    isCorrect: boolean
    difficulty: number
    mistakeType?: string
    submittedAt: Date
  }>
}

/**
 * Detect learning style from attempt patterns
 */
export async function detectLearningStyle(
  userId: string,
  classId?: string
): Promise<LearningStyle> {
  // Check cache
  const cacheKey = generateCacheKey('learning-style', { userId, classId })
  const cached = await callAI<LearningStyle>(
    [],
    {
      cacheKey,
      cacheTTL: 3600, // 1 hour
    }
  ).catch(() => null)

  if (cached) {
    return cached
  }

  // Gather attempt patterns
  const pattern = await gatherAttemptPatterns(userId, classId)

  if (pattern.totalAttempts < 5) {
    // Not enough data, return default
    return {
      visualPreference: 0.5,
      textualPreference: 0.5,
      stepByStepPreference: 0.5,
      difficultyPreference: 3,
      pacePreference: 'moderate',
      confidence: 0.3,
    }
  }

  // Use AI to analyze patterns
  const prompt = `Analyze the following student attempt patterns and detect their learning style.

Performance Data:
- Total Attempts: ${pattern.totalAttempts}
- Average Response Time: ${pattern.averageResponseTime.toFixed(1)}s
- Improvement Rate: ${(pattern.improvementRate * 100).toFixed(1)}%
- Consistency: ${(pattern.consistency * 100).toFixed(1)}%

Accuracy by Difficulty:
${pattern.accuracyByDifficulty instanceof Map
  ? Array.from(pattern.accuracyByDifficulty.entries())
      .map(([diff, stats]) => `Difficulty ${diff}: ${stats.correct}/${stats.total} (${((stats.correct / stats.total) * 100).toFixed(1)}%)`)
      .join('\n')
  : Object.entries(pattern.accuracyByDifficulty)
      .map(([diff, stats]: [string, any]) => `Difficulty ${diff}: ${stats.correct}/${stats.total} (${((stats.correct / stats.total) * 100).toFixed(1)}%)`)
      .join('\n')}

Common Mistake Patterns:
${pattern.mistakePatterns.slice(0, 5).join(', ') || 'None identified'}

Recent Attempts (last 10):
${pattern.attempts.slice(0, 10).map((a, i) => 
  `${i + 1}. ${a.isCorrect ? 'Correct' : 'Incorrect'} - Difficulty ${a.difficulty}${a.mistakeType ? ` - ${a.mistakeType}` : ''}`
).join('\n')}

Based on this data, determine:
1. visualPreference (0-1): Preference for visual content (diagrams, graphs) vs textual
2. textualPreference (0-1): Preference for written explanations
3. stepByStepPreference (0-1): Preference for step-by-step guidance (1.0) vs holistic approach (0.0)
4. difficultyPreference (1-5): Preferred difficulty level where student performs best
5. pacePreference: "fast", "moderate", or "slow" based on response times and improvement
6. confidence (0-1): How confident you are in this detection

Return ONLY a JSON object with these exact fields.`

  try {
    const style = await callAI<LearningStyle>(
      [
        {
          role: 'system',
          content: 'You are an expert in learning psychology and educational assessment. Analyze student performance patterns to detect learning styles. Output only valid JSON.',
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
        cacheTTL: 3600, // 1 hour
      }
    )

    return style
  } catch (error) {
    console.error('Error detecting learning style:', error)
    // Fallback to rule-based detection
    return calculateRuleBasedLearningStyle(pattern)
  }
}

/**
 * Gather attempt patterns
 */
async function gatherAttemptPatterns(
  userId: string,
  classId?: string
): Promise<AttemptPattern> {
  const attempts = await prisma.attempt.findMany({
    where: {
      userId,
      ...(classId && { assignment: { classId } }),
    },
    include: {
      question: {
        include: {
          skill: true,
        },
      },
    },
    orderBy: { submittedAt: 'desc' },
    take: 100,
  })

  // Calculate metrics
  const accuracyByDifficulty = new Map<number, { correct: number; total: number }>()

  for (const attempt of attempts) {
    const diff = attempt.question.difficulty
    if (!accuracyByDifficulty.has(diff)) {
      accuracyByDifficulty.set(diff, { correct: 0, total: 0 })
    }
    const stats = accuracyByDifficulty.get(diff)!
    stats.total++
    if (attempt.isCorrect) {
      stats.correct++
    }
  }

  // Estimate response time (simplified: assume 2-5 minutes per question)
  const averageResponseTime = 180 // 3 minutes average

  // Calculate improvement rate
  const recentAttempts = attempts.slice(0, 10)
  const olderAttempts = attempts.slice(10, 20)
  const recentAccuracy = recentAttempts.length > 0
    ? recentAttempts.filter((a) => a.isCorrect).length / recentAttempts.length
    : 0
  const olderAccuracy = olderAttempts.length > 0
    ? olderAttempts.filter((a) => a.isCorrect).length / olderAttempts.length
    : 0
  const improvementRate = olderAccuracy > 0 ? (recentAccuracy - olderAccuracy) / olderAccuracy : 0

  // Calculate consistency (variance in accuracy)
  const accuracyWindow = 5
  const accuracies: number[] = []
  for (let i = 0; i < attempts.length - accuracyWindow; i++) {
    const window = attempts.slice(i, i + accuracyWindow)
    const acc = window.filter((a) => a.isCorrect).length / window.length
    accuracies.push(acc)
  }
  const avgAccuracy = accuracies.length > 0
    ? accuracies.reduce((sum, a) => sum + a, 0) / accuracies.length
    : 0
  const variance = accuracies.length > 0
    ? accuracies.reduce((sum, a) => sum + Math.pow(a - avgAccuracy, 2), 0) / accuracies.length
    : 0
  const consistency = Math.max(0, 1 - variance)

  // Get mistake patterns
  const mistakeTypes = attempts
    .filter((a) => !a.isCorrect && a.mistakeType)
    .map((a) => a.mistakeType!)
  const mistakeCounts = new Map<string, number>()
  for (const type of mistakeTypes) {
    mistakeCounts.set(type, (mistakeCounts.get(type) || 0) + 1)
  }
  const mistakePatterns = Array.from(mistakeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([type]) => type)

  return {
    totalAttempts: attempts.length,
    averageResponseTime,
    accuracyByDifficulty,
    mistakePatterns,
    improvementRate,
    consistency,
    attempts: attempts.map((a) => ({
      isCorrect: a.isCorrect,
      difficulty: a.question.difficulty,
      mistakeType: a.mistakeType || undefined,
      submittedAt: a.submittedAt,
    })),
  }
}

/**
 * Rule-based learning style detection (fallback)
 */
function calculateRuleBasedLearningStyle(pattern: AttemptPattern): LearningStyle {
  // Determine difficulty preference (where accuracy is highest)
  let bestDifficulty = 3
  let bestAccuracy = 0
  const accuracyArray = pattern.accuracyByDifficulty instanceof Map
    ? Array.from(pattern.accuracyByDifficulty.entries())
    : Object.entries(pattern.accuracyByDifficulty)
  
  for (const [diff, stats] of accuracyArray) {
    const difficulty = typeof diff === 'string' ? parseInt(diff, 10) : diff
    const s = stats as { total: number; correct: number }
    if (s.total >= 3) {
      const acc = s.correct / s.total
      if (acc > bestAccuracy) {
        bestAccuracy = acc
        bestDifficulty = difficulty
      }
    }
  }

  // Determine pace preference based on improvement rate and consistency
  let pacePreference: 'fast' | 'moderate' | 'slow' = 'moderate'
  if (pattern.improvementRate > 0.2 && pattern.consistency > 0.7) {
    pacePreference = 'fast'
  } else if (pattern.improvementRate < -0.1 || pattern.consistency < 0.5) {
    pacePreference = 'slow'
  }

  // Step-by-step preference: higher if consistency is high (methodical)
  const stepByStepPreference = pattern.consistency

  // Visual vs textual: default to balanced
  const visualPreference = 0.5
  const textualPreference = 0.5

  return {
    visualPreference,
    textualPreference,
    stepByStepPreference,
    difficultyPreference: bestDifficulty,
    pacePreference,
    confidence: Math.min(0.7, pattern.totalAttempts / 20), // More data = more confidence
  }
}

/**
 * Get or create personalization profile
 */
export async function getPersonalizationProfile(
  userId: string,
  classId?: string
): Promise<LearningStyle> {
  // Check database cache first
  try {
    // Note: Prisma client needs to be regenerated after schema changes
    // Run: npx prisma generate
    const profile = await (prisma as any).aIPersonalizationProfile?.findUnique({
      where: {
        userId_classId: {
          userId,
          classId: classId || '',
        },
      },
    })

    if (profile && profile.learningStyle) {
      const style = JSON.parse(profile.learningStyle) as LearningStyle
      // Check if profile is recent (within 1 hour)
      const age = Date.now() - profile.updatedAt.getTime()
      if (age < 3600000) {
        return style
      }
    }
  } catch (error) {
    // Profile doesn't exist or error, continue to detect
  }

  // Detect learning style
  const style = await detectLearningStyle(userId, classId)

  // Save to database
  try {
    // Note: Prisma client needs to be regenerated after schema changes
    // Run: npx prisma generate
    await (prisma as any).aIPersonalizationProfile?.upsert({
      where: {
        userId_classId: {
          userId,
          classId: classId || '',
        },
      },
      create: {
        userId,
        classId: classId || null,
        learningStyle: JSON.stringify(style),
        difficultyPreference: style.difficultyPreference,
        zpdLevel: style.difficultyPreference, // Use difficulty preference as ZPD estimate
      },
      update: {
        learningStyle: JSON.stringify(style),
        difficultyPreference: style.difficultyPreference,
        zpdLevel: style.difficultyPreference,
      },
    })
  } catch (error) {
    console.error('Error saving personalization profile:', error)
  }

  return style
}

