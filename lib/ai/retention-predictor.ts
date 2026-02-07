/**
 * AI-Powered Retention Predictor
 * Uses GPT-4o to analyze performance patterns and predict forgetting curves
 */

import { prisma } from '../db'
import { callAI, generateCacheKey, AIModel } from './service'

export interface RetentionPrediction {
  retentionScore: number // 0-100
  predictedRetention: number // 0-1, probability of retention
  daysUntilForgetting: number // Estimated days until retention drops below threshold
  confidence: number // 0-1, confidence in prediction
  factors: {
    spacedRepetitionAdherence: number // 0-1
    performanceDecay: number // 0-1, how fast performance decays
    skillDifficulty: number // 1-5
    timeSinceLastReview: number // days
  }
}

export interface PerformancePattern {
  skillId: string
  skillName: string
  attempts: Array<{
    isCorrect: boolean
    submittedAt: Date
    daysSinceReview?: number
  }>
  spacedRepetitionItems: Array<{
    nextReviewAt: Date
    interval: number
    easeFactor: number
    lastReviewAt?: Date
  }>
  overallAccuracy: number
  recentAccuracy: number // Last 5 attempts
}

/**
 * Predict retention for a specific skill
 */
export async function predictRetention(
  userId: string,
  skillId: string,
  classId?: string
): Promise<RetentionPrediction> {
  // Check cache first
  const cacheKey = generateCacheKey('retention', { userId, skillId, classId })
  const cached = await callAI<RetentionPrediction>(
    [],
    {
      cacheKey,
      cacheTTL: 21600, // 6 hours
    }
  ).catch(() => null)

  if (cached) {
    return cached
  }

  // Gather performance data
  const pattern = await gatherPerformancePattern(userId, skillId, classId)

  if (pattern.attempts.length === 0) {
    // No data, return default prediction
    return {
      retentionScore: 50,
      predictedRetention: 0.5,
      daysUntilForgetting: 7,
      confidence: 0.3,
      factors: {
        spacedRepetitionAdherence: 0.5,
        performanceDecay: 0.5,
        skillDifficulty: 3,
        timeSinceLastReview: 0,
      },
    }
  }

  // Use AI to analyze and predict
  const prompt = `Analyze the following student performance data and predict retention.

Performance Data:
- Skill: ${pattern.skillName}
- Overall Accuracy: ${(pattern.overallAccuracy * 100).toFixed(1)}%
- Recent Accuracy (last 5): ${(pattern.recentAccuracy * 100).toFixed(1)}%
- Total Attempts: ${pattern.attempts.length}

Attempt History (most recent first):
${pattern.attempts.slice(0, 10).map((a, i) => 
  `${i + 1}. ${a.isCorrect ? 'Correct' : 'Incorrect'} - ${a.submittedAt.toISOString()}${a.daysSinceReview ? ` (${a.daysSinceReview} days since review)` : ''}`
).join('\n')}

Spaced Repetition Schedule:
${pattern.spacedRepetitionItems.map((item, i) => 
  `${i + 1}. Next review: ${item.nextReviewAt.toISOString()}, Interval: ${item.interval} days, Ease: ${item.easeFactor.toFixed(2)}`
).join('\n')}

Based on this data, predict:
1. Retention Score (0-100): Overall retention health
2. Predicted Retention (0-1): Probability of retaining the skill right now
3. Days Until Forgetting: Estimated days until retention drops below 70%
4. Confidence (0-1): How confident you are in this prediction
5. Factors:
   - spacedRepetitionAdherence (0-1): How well student follows spaced repetition schedule
   - performanceDecay (0-1): Rate of performance decline (higher = faster decay)
   - skillDifficulty (1-5): Estimated difficulty of this skill
   - timeSinceLastReview: Days since last review (0 if reviewed today)

Return ONLY a JSON object with these exact fields.`

  try {
    const prediction = await callAI<RetentionPrediction>(
      [
        {
          role: 'system',
          content: 'You are an expert in educational psychology and memory retention. Analyze student performance data and predict retention using Ebbinghaus forgetting curve principles and spaced repetition theory. Output only valid JSON.',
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
        cacheTTL: 21600, // 6 hours
      }
    )

    return prediction
  } catch (error) {
    console.error('Error predicting retention:', error)
    // Fallback to rule-based prediction
    return calculateRuleBasedRetention(pattern)
  }
}

/**
 * Gather performance pattern data
 */
async function gatherPerformancePattern(
  userId: string,
  skillId: string,
  classId?: string
): Promise<PerformancePattern> {
  // Get attempts
  const attempts = await prisma.attempt.findMany({
    where: {
      userId,
      question: { skillId },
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
    take: 50,
  })

  // Get spaced repetition items
  const spacedRepetitionItems = await prisma.spacedRepetitionItem.findMany({
    where: {
      userId,
      skillId,
      ...(classId && { classId }),
    },
    orderBy: { nextReviewAt: 'asc' },
  })

  // Calculate metrics
  const correctAttempts = attempts.filter((a) => a.isCorrect).length
  const overallAccuracy = attempts.length > 0 ? correctAttempts / attempts.length : 0
  const recentAttempts = attempts.slice(0, 5)
  const recentCorrect = recentAttempts.filter((a) => a.isCorrect).length
  const recentAccuracy = recentAttempts.length > 0 ? recentCorrect / recentAttempts.length : overallAccuracy

  // Calculate days since last review for each attempt
  const attemptsWithReview = attempts.map((attempt) => {
    const item = spacedRepetitionItems.find((item) => item.questionId === attempt.questionId)
    if (item && item.updatedAt) {
      const daysSince = Math.floor(
        (attempt.submittedAt.getTime() - item.updatedAt.getTime()) / (1000 * 60 * 60 * 24)
      )
      return {
        isCorrect: attempt.isCorrect,
        submittedAt: attempt.submittedAt,
        daysSinceReview: daysSince,
      }
    }
    return {
      isCorrect: attempt.isCorrect,
      submittedAt: attempt.submittedAt,
    }
  })

  return {
    skillId,
    skillName: attempts[0]?.question.skill?.name || 'Unknown',
    attempts: attemptsWithReview,
    spacedRepetitionItems: spacedRepetitionItems.map((item) => ({
      nextReviewAt: item.nextReviewAt,
      interval: item.interval,
      easeFactor: item.easeFactor,
      lastReviewAt: item.updatedAt,
    })),
    overallAccuracy,
    recentAccuracy,
  }
}

/**
 * Rule-based fallback retention prediction
 */
function calculateRuleBasedRetention(pattern: PerformancePattern): RetentionPrediction {
  const now = new Date()
  const lastAttempt = pattern.attempts[0]
  const daysSinceLastAttempt = lastAttempt
    ? Math.floor((now.getTime() - lastAttempt.submittedAt.getTime()) / (1000 * 60 * 60 * 24))
    : 0

  // Calculate spaced repetition adherence
  const dueItems = pattern.spacedRepetitionItems.filter(
    (item) => item.nextReviewAt <= now
  ).length
  const totalItems = pattern.spacedRepetitionItems.length
  const adherence = totalItems > 0 ? 1 - (dueItems / totalItems) : 0.5

  // Estimate performance decay (simplified)
  const decayRate = pattern.overallAccuracy > pattern.recentAccuracy
    ? (pattern.overallAccuracy - pattern.recentAccuracy) * 2
    : 0.1

  // Estimate days until forgetting (simplified Ebbinghaus)
  const baseRetention = pattern.recentAccuracy
  const daysUntilForgetting = Math.max(1, Math.floor(baseRetention * 14 * (1 - decayRate)))

  // Calculate retention score
  const retentionScore = Math.round(
    (baseRetention * 0.4 + adherence * 0.3 + (1 - Math.min(daysSinceLastAttempt / 30, 1)) * 0.3) * 100
  )

  // Predicted retention (current)
  const predictedRetention = Math.max(0, baseRetention - (daysSinceLastAttempt * decayRate * 0.1))

  return {
    retentionScore: Math.max(0, Math.min(100, retentionScore)),
    predictedRetention: Math.max(0, Math.min(1, predictedRetention)),
    daysUntilForgetting,
    confidence: 0.6, // Lower confidence for rule-based
    factors: {
      spacedRepetitionAdherence: adherence,
      performanceDecay: decayRate,
      skillDifficulty: 3, // Default
      timeSinceLastReview: daysSinceLastAttempt,
    },
  }
}

/**
 * Predict retention for multiple skills
 */
export async function predictRetentionForSkills(
  userId: string,
  skillIds: string[],
  classId?: string
): Promise<Map<string, RetentionPrediction>> {
  const predictions = new Map<string, RetentionPrediction>()

  // Process in batches to avoid overwhelming the API
  const batchSize = 5
  for (let i = 0; i < skillIds.length; i += batchSize) {
    const batch = skillIds.slice(i, i + batchSize)
    const batchPredictions = await Promise.all(
      batch.map((skillId) =>
        predictRetention(userId, skillId, classId).then((pred) => [skillId, pred] as const)
      )
    )

    for (const [skillId, prediction] of batchPredictions) {
      predictions.set(skillId, prediction)
    }
  }

  return predictions
}

