/**
 * AI-Powered Skill Mastery Prediction
 * Trajectory analysis and dependency graphs for mastery prediction
 */

import { prisma } from '../db'
import { callAI, generateCacheKey } from './service'
import { calculateSkillPerformance, type SkillPerformance } from '../performance-analytics'

export interface MasteryPrediction {
  skillId: string
  skillName: string
  currentMastery: number // 0-100
  predictedMastery: number // 0-100, predicted mastery in future
  trajectory: 'improving' | 'declining' | 'stable'
  timeToMastery: number // days to reach 85% mastery
  confidence: number // 0-1
  factors: {
    accuracyTrend: number // -1 to 1, improvement rate
    consistency: number // 0-1
    practiceFrequency: number // questions per week
    skillComplexity: number // 1-5
  }
}

export interface SkillDependencyGraph {
  skillId: string
  skillName: string
  prerequisites: Array<{ skillId: string; skillName: string; strength: number }>
  dependents: Array<{ skillId: string; skillName: string }>
  masteryLevel: 'mastered' | 'proficient' | 'developing' | 'needs-work'
  currentMastery: number
}

/**
 * Predict mastery for a skill
 */
export async function predictSkillMastery(
  userId: string,
  skillId: string,
  classId?: string
): Promise<MasteryPrediction> {
  // Check cache
  const cacheKey = generateCacheKey('mastery-prediction', { userId, skillId, classId })
  const cached = await callAI<MasteryPrediction>(
    [],
    {
      cacheKey,
      cacheTTL: 21600, // 6 hours
    }
  ).catch(() => null)

  if (cached) {
    return cached
  }

  // Get performance data
  const performance = await calculateSkillPerformance(userId, classId, skillId)
  const skillPerf = performance.find((p) => p.skillId === skillId)

  if (!skillPerf) {
    // No data, return default
    return {
      skillId,
      skillName: 'Unknown',
      currentMastery: 0,
      predictedMastery: 0,
      trajectory: 'stable',
      timeToMastery: 30,
      confidence: 0.3,
      factors: {
        accuracyTrend: 0,
        consistency: 0.5,
        practiceFrequency: 0,
        skillComplexity: 3,
      },
    }
  }

  // Get attempt history for trajectory analysis
  const attempts = await prisma.attempt.findMany({
    where: {
      userId,
      question: { skillId },
      ...(classId && { assignment: { classId } }),
    },
    orderBy: { submittedAt: 'desc' },
    take: 50,
  })

  // Calculate trajectory metrics
  const recentAttempts = attempts.slice(0, 10)
  const olderAttempts = attempts.slice(10, 20)
  const recentAccuracy = recentAttempts.length > 0
    ? recentAttempts.filter((a) => a.isCorrect).length / recentAttempts.length
    : skillPerf.accuracy
  const olderAccuracy = olderAttempts.length > 0
    ? olderAttempts.filter((a) => a.isCorrect).length / olderAttempts.length
    : skillPerf.accuracy
  const accuracyTrend = olderAccuracy > 0 ? (recentAccuracy - olderAccuracy) / olderAccuracy : 0

  // Calculate practice frequency (questions per week)
  if (attempts.length > 0) {
    const firstAttempt = attempts[attempts.length - 1]
    const daysSinceFirst = (new Date().getTime() - firstAttempt.submittedAt.getTime()) / (1000 * 60 * 60 * 24)
    const practiceFrequency = daysSinceFirst > 0 ? (attempts.length / daysSinceFirst) * 7 : 0
  }

  // Use AI to predict mastery
  const prompt = `Predict skill mastery for a student.

Skill: ${skillPerf.skillName}
Current Performance:
- Overall Accuracy: ${(skillPerf.accuracy * 100).toFixed(1)}%
- Recent Accuracy (last 10): ${(skillPerf.recentAccuracy * 100).toFixed(1)}%
- Total Attempts: ${skillPerf.totalAttempts}
- Mastery Level: ${skillPerf.masteryLevel}
- Trend: ${skillPerf.trend}

Trajectory Analysis:
- Accuracy Trend: ${(accuracyTrend * 100).toFixed(1)}% ${accuracyTrend > 0 ? 'improving' : accuracyTrend < 0 ? 'declining' : 'stable'}
- Consistency: ${(skillPerf.consistency * 100).toFixed(1)}%

Attempt History (last 20):
${attempts.slice(0, 20).map((a, i) => 
  `${i + 1}. ${a.isCorrect ? 'Correct' : 'Incorrect'} - ${a.submittedAt.toISOString()}`
).join('\n')}

Based on this data, predict:
1. currentMastery: Current mastery score (0-100)
2. predictedMastery: Predicted mastery in 2 weeks (0-100)
3. trajectory: "improving", "declining", or "stable"
4. timeToMastery: Days to reach 85% mastery (or -1 if unlikely)
5. confidence: Confidence in prediction (0-1)
6. factors:
   - accuracyTrend: Improvement rate (-1 to 1)
   - consistency: Performance consistency (0-1)
   - practiceFrequency: Questions per week
   - skillComplexity: Estimated complexity (1-5)

Return ONLY a JSON object with these exact fields.`

  try {
    const prediction = await callAI<MasteryPrediction>(
      [
        {
          role: 'system',
          content: 'You are an expert in educational assessment and mastery prediction. Analyze performance patterns to predict skill mastery. Output only valid JSON.',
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

    // Enhance with actual data
    prediction.skillId = skillId
    prediction.skillName = skillPerf.skillName
    prediction.factors.accuracyTrend = accuracyTrend
    prediction.factors.consistency = skillPerf.consistency

    return prediction
  } catch (error) {
    console.error('Error predicting mastery:', error)
    // Fallback to rule-based
    return calculateRuleBasedMastery(skillPerf, accuracyTrend)
  }
}

/**
 * Build skill dependency graph
 */
export async function buildSkillDependencyGraph(
  skillIds: string[],
  userId?: string,
  classId?: string
): Promise<SkillDependencyGraph[]> {
  // Get skills with dependencies
  const skills = await prisma.skill.findMany({
    where: { id: { in: skillIds } },
    include: {
      prerequisites: {
        include: {
          prerequisite: true,
        },
      },
      dependencies: {
        include: {
          skill: true,
        },
      },
    },
  })

  // Get mastery levels if user provided
  let masteryMap = new Map<string, SkillPerformance>()
  if (userId) {
    const performance = await calculateSkillPerformance(userId, classId)
    masteryMap = new Map(performance.map((p) => [p.skillId, p]))
  }

  return skills.map((skill) => {
    const perf = masteryMap.get(skill.id)
    return {
      skillId: skill.id,
      skillName: skill.name,
      prerequisites: skill.prerequisites.map((p) => ({
        skillId: p.prerequisiteId,
        skillName: p.prerequisite.name,
        strength: p.strength,
      })),
      dependents: skill.dependencies.map((d) => ({
        skillId: d.skillId,
        skillName: d.skill.name,
      })),
      masteryLevel: perf?.masteryLevel || 'needs-work',
      currentMastery: perf ? Math.round(perf.accuracy * 100) : 0,
    }
  })
}

/**
 * Get optimal learning sequence based on dependencies
 */
export async function getOptimalLearningSequence(
  skillIds: string[],
  userId?: string,
  classId?: string
): Promise<Array<{ skillId: string; skillName: string; order: number; reason: string }>> {
  const graph = await buildSkillDependencyGraph(skillIds, userId, classId)

  // Use topological sort with AI optimization
  const prompt = `Determine optimal learning sequence for these skills based on dependencies and mastery.

Skills:
${graph.map((s) => 
  `- ${s.skillName} (ID: ${s.skillId})
  Prerequisites: ${s.prerequisites.map((p) => p.skillName).join(', ') || 'None'}
  Current Mastery: ${s.currentMastery}% (${s.masteryLevel})`
).join('\n')}

Return JSON array with optimal learning order. Each item should have:
- skillId: The skill ID
- skillName: The skill name
- order: Learning order (1, 2, 3, ...)
- reason: Why this order is optimal`

  try {
    const sequence = await callAI<Array<{ skillId: string; skillName: string; order: number; reason: string }>>(
      [
        {
          role: 'system',
          content: 'You are an expert curriculum designer. Determine optimal learning sequences based on prerequisites and mastery levels.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      {
        model: 'gpt-4o',
        responseFormat: { type: 'json_object' },
        cacheKey: generateCacheKey('learning-sequence', { skillIds, userId, classId }),
        cacheTTL: 7200, // 2 hours
      }
    )

    // Handle both array and object with sequence property
    const sequenceArray = Array.isArray(sequence) ? sequence : (sequence as any).sequence || []
    return sequenceArray.sort((a, b) => a.order - b.order)
  } catch (error) {
    console.error('Error getting learning sequence:', error)
    // Fallback to topological sort
    return topologicalSort(graph)
  }
}

/**
 * Rule-based mastery prediction (fallback)
 */
function calculateRuleBasedMastery(
  performance: SkillPerformance,
  accuracyTrend: number
): MasteryPrediction {
  const currentMastery = Math.round(performance.accuracy * 100)
  const predictedMastery = Math.min(100, Math.max(0, currentMastery + (accuracyTrend * 20)))

  let trajectory: 'improving' | 'declining' | 'stable' = 'stable'
  if (accuracyTrend > 0.1) trajectory = 'improving'
  else if (accuracyTrend < -0.1) trajectory = 'declining'

  // Estimate time to mastery (85%)
  let timeToMastery = -1
  if (trajectory === 'improving' && currentMastery < 85) {
    const pointsNeeded = 85 - currentMastery
    const improvementRate = accuracyTrend * 100 // points per attempt period
    if (improvementRate > 0) {
      timeToMastery = Math.ceil((pointsNeeded / improvementRate) * 7) // Convert to days
    }
  }

  return {
    skillId: performance.skillId,
    skillName: performance.skillName,
    currentMastery,
    predictedMastery,
    trajectory,
    timeToMastery,
    confidence: Math.min(0.7, performance.totalAttempts / 20),
    factors: {
      accuracyTrend,
      consistency: performance.consistency,
      practiceFrequency: performance.totalAttempts / 4, // Rough estimate
      skillComplexity: 3,
    },
  }
}

/**
 * Topological sort for skill dependencies (fallback)
 */
function topologicalSort(graph: SkillDependencyGraph[]): Array<{ skillId: string; skillName: string; order: number; reason: string }> {
  const result: Array<{ skillId: string; skillName: string; order: number; reason: string }> = []
  const visited = new Set<string>()
  const visiting = new Set<string>()

  function visit(skill: SkillDependencyGraph, order: number) {
    if (visiting.has(skill.skillId)) {
      return // Cycle detected, skip
    }
    if (visited.has(skill.skillId)) {
      return
    }

    visiting.add(skill.skillId)

    // Visit prerequisites first
    for (const prereq of skill.prerequisites) {
      const prereqSkill = graph.find((s) => s.skillId === prereq.skillId)
      if (prereqSkill) {
        visit(prereqSkill, order)
      }
    }

    visiting.delete(skill.skillId)
    visited.add(skill.skillId)

    result.push({
      skillId: skill.skillId,
      skillName: skill.skillName,
      order: result.length + 1,
      reason: skill.prerequisites.length > 0
        ? `Prerequisites: ${skill.prerequisites.map((p) => p.skillName).join(', ')}`
        : 'No prerequisites',
    })
  }

  for (const skill of graph) {
    if (!visited.has(skill.skillId)) {
      visit(skill, 1)
    }
  }

  return result
}

