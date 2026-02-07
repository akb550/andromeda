/**
 * Spaced Repetition System
 * Implements SM-2 algorithm for scheduling review items based on performance
 */

import { prisma } from './db'

export interface SpacedRepetitionParams {
  interval: number // days until next review
  easeFactor: number // adjustment factor (default 2.5)
  repetitions: number // number of successful reviews
}

const DEFAULT_EASE_FACTOR = 2.5
const MIN_EASE_FACTOR = 1.3
const INITIAL_INTERVAL = 1 // days

/**
 * Calculate next review date using SM-2 algorithm
 */
export function calculateNextReview(
  currentParams: SpacedRepetitionParams,
  performance: number // 0-5 quality rating (0=fail, 5=perfect)
): SpacedRepetitionParams {
  let { interval, easeFactor, repetitions } = currentParams

  if (performance < 3) {
    // Failed - reset
    repetitions = 0
    interval = INITIAL_INTERVAL
  } else {
    // Passed - update ease factor and interval
    easeFactor = Math.max(
      MIN_EASE_FACTOR,
      easeFactor + (0.1 - (5 - performance) * (0.08 + (5 - performance) * 0.02))
    )

    if (repetitions === 0) {
      interval = INITIAL_INTERVAL
    } else if (repetitions === 1) {
      interval = 6
    } else {
      interval = Math.round(interval * easeFactor)
    }

    repetitions++
  }

  return {
    interval,
    easeFactor,
    repetitions,
  }
}

/**
 * Convert performance (accuracy, isCorrect) to quality rating (0-5)
 */
export function performanceToQuality(isCorrect: boolean, accuracy: number): number {
  if (!isCorrect) return 0
  if (accuracy >= 0.95) return 5
  if (accuracy >= 0.85) return 4
  if (accuracy >= 0.75) return 3
  return 2
}

/**
 * Update or create spaced repetition item after an attempt
 */
export async function updateSpacedRepetitionItem(
  userId: string,
  classId: string,
  questionId: string,
  skillId: string,
  isCorrect: boolean,
  accuracy: number = 1.0
): Promise<void> {
  const quality = performanceToQuality(isCorrect, accuracy)

  // Get or create item
  let item = await prisma.spacedRepetitionItem.findFirst({
    where: {
      userId,
      classId,
      questionId,
    },
  })

  if (!item) {
    // Create new item
    item = await prisma.spacedRepetitionItem.create({
      data: {
        userId,
        classId,
        questionId,
        skillId,
        nextReviewAt: new Date(),
        interval: INITIAL_INTERVAL,
        easeFactor: DEFAULT_EASE_FACTOR,
      },
    })
  }

  // Calculate next review
  const nextParams = calculateNextReview(
    {
      interval: item.interval,
      easeFactor: item.easeFactor,
      repetitions: 0, // We'll store this differently if needed
    },
    quality
  )

  // Update item
  const nextReviewDate = new Date()
  nextReviewDate.setDate(nextReviewDate.getDate() + nextParams.interval)

  await prisma.spacedRepetitionItem.update({
    where: { id: item.id },
    data: {
      nextReviewAt: nextReviewDate,
      interval: nextParams.interval,
      easeFactor: nextParams.easeFactor,
      updatedAt: new Date(),
    },
  })
}

/**
 * Initialize spaced repetition items for questions in an assignment
 */
export async function initializeSpacedRepetitionForAssignment(
  userId: string,
  classId: string,
  assignmentId: string
): Promise<void> {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: {
      questions: {
        include: {
          attempts: {
            where: { userId },
            orderBy: { submittedAt: 'desc' },
            take: 1,
          },
        },
      },
    },
  })

  if (!assignment) return

  for (const question of assignment.questions) {
    // Check if student has attempted this question
    const lastAttempt = question.attempts[0]
    if (!lastAttempt) continue

    // Check if item already exists
    const existing = await prisma.spacedRepetitionItem.findFirst({
      where: {
        userId,
        questionId: question.id,
      },
    })

    if (existing) {
      // Update existing item
      await updateSpacedRepetitionItem(
        userId,
        classId,
        question.id,
        question.skillId,
        lastAttempt.isCorrect,
        1.0 // We don't track accuracy per question, use 1.0 if correct
      )
    } else {
      // Create new item
      const quality = performanceToQuality(lastAttempt.isCorrect, 1.0)
      const nextParams = calculateNextReview(
        {
          interval: INITIAL_INTERVAL,
          easeFactor: DEFAULT_EASE_FACTOR,
          repetitions: 0,
        },
        quality
      )

      const nextReviewDate = new Date()
      nextReviewDate.setDate(nextReviewDate.getDate() + nextParams.interval)

      await prisma.spacedRepetitionItem.create({
        data: {
          userId,
          classId,
          questionId: question.id,
          skillId: question.skillId,
          nextReviewAt: nextReviewDate,
          interval: nextParams.interval,
          easeFactor: nextParams.easeFactor,
        },
      })
    }
  }
}

/**
 * Get items due for review
 */
export async function getDueReviewItems(
  userId: string,
  classId?: string
): Promise<Array<{
  id: string
  questionId: string
  skillId: string
  classId: string
  nextReviewAt: Date
  question: any
  skill: any
}>> {
  const items = await prisma.spacedRepetitionItem.findMany({
    where: {
      userId,
      ...(classId && { classId }),
      nextReviewAt: {
        lte: new Date(),
      },
    },
    include: {
      question: true,
      skill: true,
    },
    orderBy: {
      nextReviewAt: 'asc',
    },
    take: 20, // Limit to 20 items at a time
  })

  return items.map((item) => ({
    id: item.id,
    questionId: item.questionId,
    skillId: item.skillId,
    classId: item.classId,
    nextReviewAt: item.nextReviewAt,
    question: item.question,
    skill: item.skill,
  }))
}

/**
 * Get review statistics for a student
 */
export async function getReviewStatistics(
  userId: string,
  classId?: string
): Promise<{
  due: number
  upcoming: number // Due in next 3 days
  total: number
}> {
  const now = new Date()
  const threeDaysFromNow = new Date()
  threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3)

  const [due, upcoming, total] = await Promise.all([
    prisma.spacedRepetitionItem.count({
      where: {
        userId,
        ...(classId && { classId }),
        nextReviewAt: { lte: now },
      },
    }),
    prisma.spacedRepetitionItem.count({
      where: {
        userId,
        ...(classId && { classId }),
        nextReviewAt: {
          gte: now,
          lte: threeDaysFromNow,
        },
      },
    }),
    prisma.spacedRepetitionItem.count({
      where: {
        userId,
        ...(classId && { classId }),
      },
    }),
  ])

  return { due, upcoming, total }
}

/**
 * Review retention score (% of items not overdue).
 * Enhanced with AI-powered retention prediction.
 * Same metric used on the review page "Retention Score" card.
 */
export async function getReviewRetentionScore(
  userId: string,
  classId?: string
): Promise<number | null> {
  const { due, total } = await getReviewStatistics(userId, classId)
  if (total === 0) return null

  // Base score from spaced repetition schedule
  const baseScore = Math.round((1 - due / total) * 100)

  // Enhance with AI retention prediction if available
  try {
    const { predictRetentionForSkills } = await import('./ai/retention-predictor')
    
    // Get skills from spaced repetition items
    const items = await prisma.spacedRepetitionItem.findMany({
      where: {
        userId,
        ...(classId && { classId }),
      },
      select: { skillId: true },
      distinct: ['skillId'],
      take: 10, // Limit to top 10 skills for performance
    })

    if (items.length > 0) {
      const skillIds = items.map((item) => item.skillId)
      const predictions = await predictRetentionForSkills(userId, skillIds, classId)

      // Calculate weighted average retention score
      let totalRetention = 0
      let count = 0
      for (const [_, prediction] of predictions) {
        totalRetention += prediction.retentionScore * prediction.confidence
        count += prediction.confidence
      }

      if (count > 0) {
        const aiScore = totalRetention / count
        // Blend base score (70%) with AI prediction (30%)
        return Math.round(baseScore * 0.7 + aiScore * 0.3)
      }
    }
  } catch (error) {
    // If AI prediction fails, fall back to base score
    console.error('Error getting AI retention prediction:', error)
  }

  return baseScore
}

