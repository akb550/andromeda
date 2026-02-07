/**
 * Enhanced Review Recommendation Engine
 * AI-powered prioritization and adaptive scheduling for spaced repetition reviews
 */

import { prisma } from '../db'
import { predictRetention, predictRetentionForSkills, type RetentionPrediction } from './retention-predictor'
import { getDueReviewItems, getReviewStatistics } from '../spaced-repetition'
import { callAI, generateCacheKey } from './service'

export interface ReviewRecommendation {
  itemId: string
  questionId: string
  skillId: string
  skillName: string
  priority: number // 0-100, higher = more urgent
  reason: string // Why this item is recommended
  predictedRetention: number // 0-1
  daysOverdue: number
  estimatedTimeMinutes: number
  question: {
    prompt: string
    type: string
  }
}

export interface ReviewPlan {
  recommendations: ReviewRecommendation[]
  totalItems: number
  estimatedTotalTime: number // minutes
  retentionScore: number // 0-100
  focusAreas: string[] // Top skills to focus on
}

/**
 * Get personalized review recommendations
 */
export async function getReviewRecommendations(
  userId: string,
  classId?: string,
  limit: number = 20
): Promise<ReviewPlan> {
  // Get due items
  const dueItems = await getDueReviewItems(userId, classId)

  if (dueItems.length === 0) {
    const stats = await getReviewStatistics(userId, classId)
    return {
      recommendations: [],
      totalItems: stats.total,
      estimatedTotalTime: 0,
      retentionScore: stats.total > 0 ? 100 : 0,
      focusAreas: [],
    }
  }

  // Get retention predictions for all skills
  const skillIds = Array.from(new Set(dueItems.map((item) => item.skillId)))
  const retentionPredictions = await predictRetentionForSkills(userId, skillIds, classId)

  // Get upcoming assignments to prioritize skills
  const upcomingAssignments = await prisma.assignment.findMany({
    where: {
      ...(classId && { classId }),
      status: 'PUBLISHED',
      dueAt: {
        gte: new Date(),
        lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Next 7 days
      },
    },
    include: {
      assignmentSkills: {
        include: {
          skill: true,
        },
      },
    },
  })

  const upcomingSkillIds = new Set(
    upcomingAssignments.flatMap((a) => a.assignmentSkills.map((as) => as.skillId))
  )

  // Build recommendations with AI-powered prioritization
  const recommendations: ReviewRecommendation[] = []

  for (const item of dueItems) {
    const prediction = retentionPredictions.get(item.skillId)
    const daysOverdue = Math.floor(
      (new Date().getTime() - item.nextReviewAt.getTime()) / (1000 * 60 * 60 * 24)
    )

    // Calculate priority using AI if we have enough data
    let priority = calculatePriority(item, prediction, daysOverdue, upcomingSkillIds.has(item.skillId))

    // Use AI to generate reason if we have prediction data
    let reason = generatePriorityReason(item, prediction, daysOverdue, upcomingSkillIds.has(item.skillId))

    recommendations.push({
      itemId: item.id,
      questionId: item.questionId,
      skillId: item.skillId,
      skillName: item.skill?.name || 'Unknown',
      priority,
      reason,
      predictedRetention: prediction?.predictedRetention || 0.5,
      daysOverdue: Math.max(0, daysOverdue),
      estimatedTimeMinutes: estimateTimeMinutes(item.question),
      question: {
        prompt: item.question.prompt || '',
        type: item.question.type || 'SHORT',
      },
    })
  }

  // Sort by priority
  recommendations.sort((a, b) => b.priority - a.priority)

  // Use AI to refine top recommendations if we have many items
  if (recommendations.length > 10) {
    const topRecommendations = await refineRecommendationsWithAI(
      recommendations.slice(0, Math.min(limit * 2, recommendations.length)),
      limit
    )
    recommendations.splice(0, topRecommendations.length, ...topRecommendations)
  }

  // Calculate overall retention score
  const retentionScore = await calculateOverallRetentionScore(userId, classId, retentionPredictions)

  // Get focus areas
  const focusAreas = getFocusAreas(recommendations, retentionPredictions)

  return {
    recommendations: recommendations.slice(0, limit),
    totalItems: dueItems.length,
    estimatedTotalTime: recommendations
      .slice(0, limit)
      .reduce((sum, r) => sum + r.estimatedTimeMinutes, 0),
    retentionScore,
    focusAreas,
  }
}

/**
 * Calculate priority score (0-100)
 */
function calculatePriority(
  item: any,
  prediction: RetentionPrediction | undefined,
  daysOverdue: number,
  isUpcoming: boolean
): number {
  let priority = 50 // Base priority

  // Retention-based priority
  if (prediction) {
    // Lower predicted retention = higher priority
    priority += (1 - prediction.predictedRetention) * 30
    // Lower confidence = slightly lower priority (less certain)
    priority -= (1 - prediction.confidence) * 10
  }

  // Overdue priority (exponential)
  priority += Math.min(daysOverdue * 5, 30)

  // Upcoming assignment priority
  if (isUpcoming) {
    priority += 15
  }

  // Skill difficulty (harder skills need more review)
  if (prediction?.factors.skillDifficulty) {
    priority += (prediction.factors.skillDifficulty - 3) * 5
  }

  return Math.max(0, Math.min(100, priority))
}

/**
 * Generate priority reason
 */
function generatePriorityReason(
  item: any,
  prediction: RetentionPrediction | undefined,
  daysOverdue: number,
  isUpcoming: boolean
): string {
  const reasons: string[] = []

  if (daysOverdue > 0) {
    reasons.push(`${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue`)
  }

  if (prediction) {
    if (prediction.predictedRetention < 0.5) {
      reasons.push('Low retention risk')
    }
    if (prediction.factors.spacedRepetitionAdherence < 0.5) {
      reasons.push('Review schedule needs attention')
    }
  }

  if (isUpcoming) {
    reasons.push('Upcoming assignment')
  }

  if (reasons.length === 0) {
    return 'Scheduled review'
  }

  return reasons.join(', ')
}

/**
 * Refine recommendations using AI
 */
async function refineRecommendationsWithAI(
  recommendations: ReviewRecommendation[],
  limit: number
): Promise<ReviewRecommendation[]> {
  try {
    const prompt = `You are an expert in spaced repetition and learning optimization. Rank these review items by priority for optimal learning.

Review Items:
${recommendations.map((r, i) => 
  `${i + 1}. ${r.skillName} - Priority: ${r.priority}, Retention: ${(r.predictedRetention * 100).toFixed(0)}%, Overdue: ${r.daysOverdue} days, Reason: ${r.reason}`
).join('\n')}

Consider:
1. Retention risk (lower retention = higher priority)
2. Overdue status
3. Upcoming assignments
4. Optimal spacing (don't review too many similar skills at once)
5. Cognitive load (mix difficulty levels)

Return a JSON array of the top ${limit} item indices (0-based) in order of priority.`

    const result = await callAI<{ topIndices: number[] }>(
      [
        {
          role: 'system',
          content: 'You are an expert in educational optimization. Output only valid JSON with a "topIndices" array.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      {
        model: 'gpt-4o',
        responseFormat: { type: 'json_object' },
        cacheKey: generateCacheKey('review-refine', { recommendations: recommendations.length, limit }),
        cacheTTL: 3600, // 1 hour
      }
    )

    const topIndices = result.topIndices || []
    return topIndices.map((idx) => recommendations[idx]).filter(Boolean)
  } catch (error) {
    console.error('Error refining recommendations:', error)
    // Fallback to original order
    return recommendations.slice(0, limit)
  }
}

/**
 * Estimate time in minutes for a question
 */
function estimateTimeMinutes(question: any): number {
  // Base estimate: 2-5 minutes depending on type
  const baseTime: Record<string, number> = {
    MCQ: 1,
    NUMERIC: 2,
    SHORT: 3,
  }

  return baseTime[question.type] || 3
}

/**
 * Calculate overall retention score
 */
async function calculateOverallRetentionScore(
  userId: string,
  classId: string | undefined,
  predictions: Map<string, RetentionPrediction>
): Promise<number> {
  if (predictions.size === 0) {
    const stats = await getReviewStatistics(userId, classId)
    return stats.total > 0 ? Math.round((1 - stats.due / stats.total) * 100) : 0
  }

  // Weighted average of retention scores
  let totalScore = 0
  let totalWeight = 0

  for (const [_, prediction] of Array.from(predictions)) {
    const weight = prediction.confidence
    totalScore += prediction.retentionScore * weight
    totalWeight += weight
  }

  return totalWeight > 0 ? Math.round(totalScore / totalWeight) : 0
}

/**
 * Get focus areas (top skills needing attention)
 */
function getFocusAreas(
  recommendations: ReviewRecommendation[],
  predictions: Map<string, RetentionPrediction>
): string[] {
  // Group by skill and calculate average priority
  const skillPriorities = new Map<string, { total: number; count: number; name: string }>()

  for (const rec of recommendations.slice(0, 10)) {
    if (!skillPriorities.has(rec.skillId)) {
      skillPriorities.set(rec.skillId, { total: 0, count: 0, name: rec.skillName })
    }
    const entry = skillPriorities.get(rec.skillId)!
    entry.total += rec.priority
    entry.count++
  }

  // Sort by average priority
  const sorted = Array.from(skillPriorities.entries())
    .map(([skillId, data]) => ({
      skillId,
      name: data.name,
      avgPriority: data.total / data.count,
    }))
    .sort((a, b) => b.avgPriority - a.avgPriority)
    .slice(0, 3)

  return sorted.map((s) => s.name)
}

