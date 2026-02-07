/**
 * Skill Practice Recommendation System
 * Personalized practice plans based on mastery predictions
 */

import { prisma } from '../db'
import { predictSkillMastery, buildSkillDependencyGraph, getOptimalLearningSequence } from './skill-mastery'
import { callAI, generateCacheKey } from './service'
import { calculateSkillPerformance, getWeakSkills } from '../performance-analytics'

export interface PracticeRecommendation {
  skillId: string
  skillName: string
  priority: number // 0-100
  recommendedQuestions: number
  recommendedDifficulty: number // 1-5
  estimatedTime: number // minutes
  reason: string
  focusAreas: string[] // Specific areas to focus on
}

export interface PracticePlan {
  recommendations: PracticeRecommendation[]
  totalQuestions: number
  estimatedTotalTime: number // minutes
  focusSkills: string[] // Top 3 skills to focus on
  learningPath?: Array<{ skillId: string; skillName: string; order: number }>
}

/**
 * Generate personalized practice plan
 */
export async function generatePracticePlan(
  userId: string,
  classId: string,
  targetSkillIds?: string[]
): Promise<PracticePlan> {
  // Get skills to analyze
  let skillIds = targetSkillIds || []

  if (skillIds.length === 0) {
    // Get weak skills
    const weakSkills = await getWeakSkills(userId, classId)
    skillIds = weakSkills.slice(0, 10).map((ws) => ws.skillId)

    // If no weak skills, get recent assignment skills
    if (skillIds.length === 0) {
      const recentAssignment = await prisma.assignment.findFirst({
        where: {
          classId,
          status: 'PUBLISHED',
        },
        include: {
          assignmentSkills: true,
        },
        orderBy: { createdAt: 'desc' },
      })

      if (recentAssignment) {
        skillIds = recentAssignment.assignmentSkills.map((as) => as.skillId)
      }
    }
  }

  if (skillIds.length === 0) {
    return {
      recommendations: [],
      totalQuestions: 0,
      estimatedTotalTime: 0,
      focusSkills: [],
    }
  }

  // Get mastery predictions for all skills
  const masteryPredictions = await Promise.all(
    skillIds.map((skillId) => predictSkillMastery(userId, skillId, classId))
  )

  // Get performance data
  const performance = await calculateSkillPerformance(userId, classId)
  const performanceMap = new Map(performance.map((p) => [p.skillId, p]))

  // Use AI to generate recommendations
  const prompt = `Generate a personalized practice plan for a student.

Skills to Practice:
${masteryPredictions.map((m) => 
  `- ${m.skillName} (ID: ${m.skillId})
  Current Mastery: ${m.currentMastery}%
  Predicted Mastery: ${m.predictedMastery}%
  Trajectory: ${m.trajectory}
  Time to Mastery: ${m.timeToMastery > 0 ? `${m.timeToMastery} days` : 'Unlikely'}
  Factors: Accuracy trend ${(m.factors.accuracyTrend * 100).toFixed(1)}%, Consistency ${(m.factors.consistency * 100).toFixed(1)}%`
).join('\n')}

Based on this data, create practice recommendations. For each skill, determine:
1. priority: How urgent it is to practice (0-100)
2. recommendedQuestions: Number of questions to practice (3-10)
3. recommendedDifficulty: Optimal difficulty level (1-5)
4. estimatedTime: Estimated time in minutes
5. reason: Why this practice is recommended
6. focusAreas: Specific areas within the skill to focus on (array of strings)

Prioritize skills that:
- Have low current mastery but improving trajectory
- Are prerequisites for other skills
- Have declining performance
- Are close to mastery (within 10%)

Return JSON with "recommendations" array containing practice recommendations for each skill.`

  try {
    const result = await callAI<{ recommendations: PracticeRecommendation[] }>(
      [
        {
          role: 'system',
          content: 'You are an expert in personalized learning and practice optimization. Generate optimal practice plans based on mastery predictions.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      {
        model: 'gpt-4o',
        responseFormat: { type: 'json_object' },
        cacheKey: generateCacheKey('practice-plan', { userId, classId, skillIds }),
        cacheTTL: 3600, // 1 hour
      }
    )

    const recommendations = result.recommendations || []

    // Enhance with actual skill data
    const enhancedRecommendations = recommendations.map((rec) => {
      const mastery = masteryPredictions.find((m) => m.skillId === rec.skillId)
      const perf = performanceMap.get(rec.skillId)

      return {
        ...rec,
        skillName: mastery?.skillName || rec.skillName,
        recommendedDifficulty: rec.recommendedDifficulty || (perf ? Math.round(perf.accuracy * 5) : 3),
        recommendedQuestions: rec.recommendedQuestions || 5,
      }
    })

    // Sort by priority
    enhancedRecommendations.sort((a, b) => b.priority - a.priority)

    // Get learning path if multiple skills
    let learningPath: Array<{ skillId: string; skillName: string; order: number }> | undefined
    if (skillIds.length > 3) {
      const sequence = await getOptimalLearningSequence(skillIds, userId, classId)
      learningPath = sequence.map((s) => ({
        skillId: s.skillId,
        skillName: s.skillName,
        order: s.order,
      }))
    }

    // Calculate totals
    const totalQuestions = enhancedRecommendations.reduce((sum, r) => sum + r.recommendedQuestions, 0)
    const estimatedTotalTime = enhancedRecommendations.reduce((sum, r) => sum + r.estimatedTime, 0)
    const focusSkills = enhancedRecommendations.slice(0, 3).map((r) => r.skillName)

    return {
      recommendations: enhancedRecommendations,
      totalQuestions,
      estimatedTotalTime,
      focusSkills,
      learningPath,
    }
  } catch (error) {
    console.error('Error generating practice plan:', error)
    // Fallback to rule-based recommendations
    return generateRuleBasedPracticePlan(masteryPredictions, performanceMap)
  }
}

/**
 * Rule-based practice plan (fallback)
 */
function generateRuleBasedPracticePlan(
  masteryPredictions: any[],
  performanceMap: Map<string, any>
): PracticePlan {
  const recommendations: PracticeRecommendation[] = masteryPredictions.map((mastery) => {
    const perf = performanceMap.get(mastery.skillId)
    const priority = calculatePriority(mastery, perf)
    const questions = priority > 70 ? 8 : priority > 50 ? 5 : 3
    const difficulty = perf ? Math.max(1, Math.min(5, Math.round(perf.accuracy * 5))) : 3

    return {
      skillId: mastery.skillId,
      skillName: mastery.skillName,
      priority,
      recommendedQuestions: questions,
      recommendedDifficulty: difficulty,
      estimatedTime: questions * 3, // 3 minutes per question
      reason: mastery.trajectory === 'declining'
        ? 'Performance is declining, needs practice'
        : mastery.currentMastery < 50
        ? 'Low mastery, needs foundational practice'
        : mastery.currentMastery < 85
        ? 'Approaching mastery, needs reinforcement'
        : 'Maintain mastery with periodic practice',
      focusAreas: [],
    }
  })

  recommendations.sort((a, b) => b.priority - a.priority)

  const totalQuestions = recommendations.reduce((sum, r) => sum + r.recommendedQuestions, 0)
  const estimatedTotalTime = recommendations.reduce((sum, r) => sum + r.estimatedTime, 0)
  const focusSkills = recommendations.slice(0, 3).map((r) => r.skillName)

  return {
    recommendations,
    totalQuestions,
    estimatedTotalTime,
    focusSkills,
  }
}

/**
 * Calculate priority score
 */
function calculatePriority(mastery: any, perf: any): number {
  let priority = 50 // Base

  // Low mastery = higher priority
  if (mastery.currentMastery < 50) priority += 30
  else if (mastery.currentMastery < 70) priority += 20
  else if (mastery.currentMastery < 85) priority += 10

  // Declining trajectory = higher priority
  if (mastery.trajectory === 'declining') priority += 20
  else if (mastery.trajectory === 'improving') priority += 5

  // Close to mastery = moderate priority
  if (mastery.currentMastery >= 75 && mastery.currentMastery < 85) priority += 15

  return Math.max(0, Math.min(100, priority))
}

