/**
 * Personalized Infinite Practice System
 * Real-time adaptation with continuous personalization
 */

import { generateNextBatch, recordPracticePerformance, getSessionStats, type InfinitePracticeSession } from './infinite-practice'
import { getPersonalizationProfile, type LearningStyle } from './learning-style-detector'
import { callAI } from './service'
import { prisma } from '../db'

export interface PersonalizedPracticeState {
  sessionId: string
  userId: string
  classId: string
  currentSkillFocus: string[]
  adaptiveDifficulty: number
  learningVelocity: number // Questions per minute
  engagementScore: number // 0-1
  lastAdaptation: Date
}

/**
 * Get next personalized question with real-time adaptation
 */
export async function getNextPersonalizedQuestion(
  sessionId: string,
  userId: string,
  classId: string
): Promise<{
  question: any
  skillId: string
  difficulty: number
  reason: string
  estimatedTime: number
}> {
  // Get session stats
  const stats = getSessionStats(sessionId)
  if (!stats) {
    throw new Error('Session not found')
  }

  // Get learning profile
  const learningStyle = await getPersonalizationProfile(userId, classId).catch(() => undefined)

  // Get recent performance
  const recentAttempts = await prisma.attempt.findMany({
    where: {
      userId,
      assignment: { classId },
    },
    include: {
      question: {
        include: {
          skill: true,
        },
      },
    },
    orderBy: { submittedAt: 'desc' },
    take: 10,
  })

  // Use AI to determine optimal next question
  const prompt = `Determine the optimal next practice question for a student.

Current Session Stats:
- Total Questions: ${stats.totalQuestions}
- Accuracy: ${(stats.accuracy * 100).toFixed(1)}%
- Current Difficulty: ${stats.currentDifficulty.toFixed(1)}/5

Recent Performance (last 10 attempts):
${recentAttempts.slice(0, 5).map((a, i) => 
  `${i + 1}. ${a.isCorrect ? 'Correct' : 'Incorrect'} - ${a.question.skill.name} (Difficulty ${a.question.difficulty})`
).join('\n')}

Learning Style:
${learningStyle ? `
- Step-by-step preference: ${(learningStyle.stepByStepPreference * 100).toFixed(0)}%
- Difficulty preference: ${learningStyle.difficultyPreference}
- Pace: ${learningStyle.pacePreference}
` : 'Not available'}

Based on this data, determine:
1. optimalDifficulty: Next question difficulty (1-5)
2. skillFocus: Which skill to focus on (skill ID)
3. reason: Why this question is optimal
4. estimatedTime: Estimated time in minutes

Consider:
- Zone of Proximal Development (ZPD)
- Recent performance trends
- Learning velocity
- Engagement patterns
- Optimal challenge level`

  try {
    const recommendation = await callAI<{
      optimalDifficulty: number
      skillFocus: string
      reason: string
      estimatedTime: number
    }>(
      [
        {
          role: 'system',
          content: 'You are an expert in adaptive learning and personalized education. Determine optimal next questions based on real-time performance data.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      {
        model: 'gpt-4o',
        responseFormat: { type: 'json_object' },
        maxTokens: 500,
      }
    )

    // Generate question based on recommendation
    const skill = await prisma.skill.findUnique({
      where: { id: recommendation.skillFocus },
    })

    if (!skill) {
      throw new Error('Skill not found')
    }

    // Import and use practice generator
    const { generatePracticeQuestions } = await import('./practice-generator')
    const questions = await generatePracticeQuestions({
      skillId: skill.id,
      skillName: skill.name,
      skillDescription: skill.description || undefined,
      subject: skill.subject,
      difficulty: Math.round(recommendation.optimalDifficulty),
      learningStyle,
      targetCount: 1,
    })

    if (questions.length === 0) {
      throw new Error('Failed to generate question')
    }

    return {
      question: questions[0],
      skillId: skill.id,
      difficulty: recommendation.optimalDifficulty,
      reason: recommendation.reason,
      estimatedTime: recommendation.estimatedTime,
    }
  } catch (error) {
    console.error('Error getting personalized question:', error)
    // Fallback to session-based generation
    const questions = await generateNextBatch(sessionId as any, 1)
    if (questions.length === 0) {
      throw new Error('Failed to generate question')
    }

    return {
      question: questions[0],
      skillId: questions[0].skillId,
      difficulty: questions[0].difficulty,
      reason: 'Adaptive practice based on session performance',
      estimatedTime: 3,
    }
  }
}

/**
 * Update learning profile in real-time
 */
export async function updateLearningProfileRealTime(
  userId: string,
  classId: string,
  performance: {
    isCorrect: boolean
    responseTime: number // seconds
    difficulty: number
  }
): Promise<void> {
  // Get current profile
  const profile = await prisma.aIPersonalizationProfile.findUnique({
    where: {
      userId_classId: {
        userId,
        classId: classId || '',
      },
    },
  })

  if (!profile) return

  const learningStyle = profile.learningStyle ? JSON.parse(profile.learningStyle) as LearningStyle : null

  if (!learningStyle) return

  // Update difficulty preference based on performance
  if (performance.isCorrect && performance.responseTime < 120) {
    // Fast and correct - can handle higher difficulty
    learningStyle.difficultyPreference = Math.min(5, learningStyle.difficultyPreference + 0.1)
  } else if (!performance.isCorrect && performance.responseTime > 300) {
    // Slow and incorrect - lower difficulty
    learningStyle.difficultyPreference = Math.max(1, learningStyle.difficultyPreference - 0.1)
  }

  // Update profile
  await prisma.aIPersonalizationProfile.update({
    where: {
      userId_classId: {
        userId,
        classId: classId || '',
      },
    },
    data: {
      learningStyle: JSON.stringify(learningStyle),
      difficultyPreference: learningStyle.difficultyPreference,
      zpdLevel: learningStyle.difficultyPreference,
    },
  })
}

/**
 * Calculate learning velocity
 */
export function calculateLearningVelocity(
  performanceHistory: Array<{ timestamp: Date; isCorrect: boolean }>
): number {
  if (performanceHistory.length < 2) return 0

  const sorted = performanceHistory.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
  const timeSpan = (sorted[sorted.length - 1].timestamp.getTime() - sorted[0].timestamp.getTime()) / 1000 / 60 // minutes
  const questionsPerMinute = performanceHistory.length / Math.max(1, timeSpan)

  return questionsPerMinute
}

/**
 * Calculate engagement score
 */
export function calculateEngagementScore(
  performanceHistory: Array<{ timestamp: Date; isCorrect: boolean }>,
  recentWindowMinutes: number = 10
): number {
  const now = new Date()
  const cutoff = new Date(now.getTime() - recentWindowMinutes * 60 * 1000)

  const recent = performanceHistory.filter((p) => p.timestamp >= cutoff)
  if (recent.length === 0) return 0.5 // Neutral

  // Engagement based on:
  // 1. Activity frequency (more = higher engagement)
  // 2. Consistency (regular intervals = higher engagement)
  // 3. Performance (better performance = higher engagement)

  const frequencyScore = Math.min(1, recent.length / 5) // 5 questions in window = max score
  const accuracyScore = recent.filter((p) => p.isCorrect).length / recent.length

  // Consistency: check if questions are evenly spaced
  const intervals: number[] = []
  for (let i = 1; i < recent.length; i++) {
    intervals.push((recent[i].timestamp.getTime() - recent[i - 1].timestamp.getTime()) / 1000 / 60)
  }
  const avgInterval = intervals.length > 0
    ? intervals.reduce((sum, i) => sum + i, 0) / intervals.length
    : 0
  const consistencyScore = avgInterval > 0 && avgInterval < 5 ? 1 - (avgInterval / 5) : 0.5

  return (frequencyScore * 0.4 + accuracyScore * 0.4 + consistencyScore * 0.2)
}

