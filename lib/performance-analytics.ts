/**
 * Performance Analytics Utilities
 * Tracks student performance over time, calculates mastery levels, and identifies weak areas
 */

import { prisma } from './db'

export interface SkillPerformance {
  skillId: string
  skillName: string
  accuracy: number // 0-1
  totalAttempts: number
  correctAttempts: number
  recentAccuracy: number // Last 10 attempts
  trend: 'improving' | 'declining' | 'stable'
  masteryLevel: 'mastered' | 'proficient' | 'developing' | 'needs-work'
}

export interface PerformanceSnapshot {
  userId: string
  classId?: string
  skillId?: string
  timestamp: Date
  accuracy: number
  attemptsCount: number
}

const MASTERY_THRESHOLD = 0.85 // 85% for mastery
const PROFICIENT_THRESHOLD = 0.70 // 70% for proficient
const DEVELOPING_THRESHOLD = 0.50 // 50% for developing

/**
 * Calculate skill performance for a student in a class or across all classes
 */
export async function calculateSkillPerformance(
  userId: string,
  classId?: string,
  skillId?: string
): Promise<SkillPerformance[]> {
  // Get all attempts matching criteria
  const attempts = await prisma.attempt.findMany({
    where: {
      userId,
      ...(classId && { assignment: { classId } }),
      ...(skillId && { question: { skillId } }),
    },
    include: {
      question: {
        include: {
          skill: true,
        },
      },
    },
    orderBy: {
      submittedAt: 'desc',
    },
  })

  // Group by skill
  const skillMap = new Map<string, SkillPerformance>()

  for (const attempt of attempts) {
    const skill = attempt.question.skill
    if (!skill) continue

    if (!skillMap.has(skill.id)) {
      skillMap.set(skill.id, {
        skillId: skill.id,
        skillName: skill.name,
        accuracy: 0,
        totalAttempts: 0,
        correctAttempts: 0,
        recentAccuracy: 0,
        trend: 'stable',
        masteryLevel: 'needs-work',
      })
    }

    const perf = skillMap.get(skill.id)!
    perf.totalAttempts++
    if (attempt.isCorrect) {
      perf.correctAttempts++
    }
  }

  // Calculate accuracy and trends
  const results: SkillPerformance[] = []

  for (const [skillId, perf] of Array.from(skillMap.entries())) {
    if (perf.totalAttempts === 0) continue

    perf.accuracy = perf.correctAttempts / perf.totalAttempts

    // Calculate recent accuracy (last 10 attempts)
    const recentAttempts = attempts
      .filter((a) => a.question.skillId === skillId)
      .slice(0, 10)
    const recentCorrect = recentAttempts.filter((a) => a.isCorrect).length
    perf.recentAccuracy =
      recentAttempts.length > 0 ? recentCorrect / recentAttempts.length : perf.accuracy

    // Determine trend
    if (recentAttempts.length >= 5) {
      const olderAttempts = recentAttempts.slice(5)
      const olderCorrect = olderAttempts.filter((a) => a.isCorrect).length
      const olderAccuracy = olderCorrect / olderAttempts.length

      if (perf.recentAccuracy > olderAccuracy + 0.1) {
        perf.trend = 'improving'
      } else if (perf.recentAccuracy < olderAccuracy - 0.1) {
        perf.trend = 'declining'
      } else {
        perf.trend = 'stable'
      }
    }

    // Determine mastery level
    if (perf.accuracy >= MASTERY_THRESHOLD && perf.totalAttempts >= 5) {
      perf.masteryLevel = 'mastered'
    } else if (perf.accuracy >= PROFICIENT_THRESHOLD) {
      perf.masteryLevel = 'proficient'
    } else if (perf.accuracy >= DEVELOPING_THRESHOLD) {
      perf.masteryLevel = 'developing'
    } else {
      perf.masteryLevel = 'needs-work'
    }

    results.push(perf)
  }

  return results.sort((a, b) => b.totalAttempts - a.totalAttempts)
}

/**
 * Get weak skills for a student (below proficient threshold)
 */
export async function getWeakSkills(
  userId: string,
  classId?: string
): Promise<SkillPerformance[]> {
  const performance = await calculateSkillPerformance(userId, classId)
  return performance.filter((p) => p.masteryLevel === 'needs-work' || p.masteryLevel === 'developing')
}

/**
 * Get performance snapshot for a time period
 */
export async function getPerformanceSnapshot(
  userId: string,
  startDate: Date,
  endDate: Date,
  classId?: string,
  skillId?: string
): Promise<PerformanceSnapshot> {
  const attempts = await prisma.attempt.findMany({
    where: {
      userId,
      submittedAt: {
        gte: startDate,
        lte: endDate,
      },
      ...(classId && { assignment: { classId } }),
      ...(skillId && { question: { skillId } }),
    },
  })

  const correctCount = attempts.filter((a) => a.isCorrect).length
  const accuracy = attempts.length > 0 ? correctCount / attempts.length : 0

  return {
    userId,
    classId,
    skillId,
    timestamp: endDate,
    accuracy,
    attemptsCount: attempts.length,
  }
}

/**
 * Get performance trend over time (weekly snapshots)
 */
export async function getPerformanceTrend(
  userId: string,
  weeks: number = 4,
  classId?: string,
  skillId?: string
): Promise<PerformanceSnapshot[]> {
  const snapshots: PerformanceSnapshot[] = []
  const now = new Date()

  for (let i = weeks - 1; i >= 0; i--) {
    const endDate = new Date(now)
    endDate.setDate(endDate.getDate() - i * 7)
    const startDate = new Date(endDate)
    startDate.setDate(startDate.getDate() - 7)

    const snapshot = await getPerformanceSnapshot(
      userId,
      startDate,
      endDate,
      classId,
      skillId
    )
    snapshots.push(snapshot)
  }

  return snapshots
}

/**
 * Calculate assignment completion rate for a student
 */
export async function getAssignmentCompletionRate(
  userId: string,
  classId?: string
): Promise<{ completed: number; total: number; rate: number }> {
  const assignments = await prisma.assignment.findMany({
    where: {
      ...(classId && { classId }),
      status: 'PUBLISHED',
    },
    include: {
      questions: {
        include: {
          attempts: {
            where: { userId },
          },
        },
      },
    },
  })

  let completed = 0
  let total = assignments.length

  for (const assignment of assignments) {
    const allCompleted = assignment.questions.every(
      (q) => q.attempts.length > 0 && q.attempts[0].isCorrect
    )
    if (allCompleted) {
      completed++
    }
  }

  return {
    completed,
    total,
    rate: total > 0 ? completed / total : 0,
  }
}

/**
 * Get skill mastery over time (last 7 days, daily)
 */
export async function getSkillMasteryOverTime(
  userId: string,
  classId?: string
): Promise<number[]> {
  const values: number[] = []
  const now = new Date()
  
  for (let i = 6; i >= 0; i--) {
    const endDate = new Date(now)
    endDate.setDate(endDate.getDate() - i)
    endDate.setHours(23, 59, 59, 999)
    const startDate = new Date(endDate)
    startDate.setHours(0, 0, 0, 0)
    
    const attempts = await prisma.attempt.findMany({
      where: {
        userId,
        submittedAt: {
          gte: startDate,
          lte: endDate,
        },
        ...(classId && { assignment: { classId } }),
      },
    })
    
    const correct = attempts.filter((a) => a.isCorrect).length
    const accuracy = attempts.length > 0 ? correct / attempts.length : 0
    values.push(accuracy)
  }
  
  return values
}

/**
 * Get practice frequency (last 7 days, daily question count)
 */
export async function getPracticeFrequency(
  userId: string,
  classId?: string
): Promise<number[]> {
  const values: number[] = []
  const now = new Date()
  
  for (let i = 6; i >= 0; i--) {
    const endDate = new Date(now)
    endDate.setDate(endDate.getDate() - i)
    endDate.setHours(23, 59, 59, 999)
    const startDate = new Date(endDate)
    startDate.setHours(0, 0, 0, 0)
    
    const count = await prisma.attempt.count({
      where: {
        userId,
        submittedAt: {
          gte: startDate,
          lte: endDate,
        },
        ...(classId && { assignment: { classId } }),
      },
    })
    
    values.push(count)
  }
  
  return values
}

/**
 * Get improvement rate (weekly accuracy change)
 */
export async function getImprovementRate(
  userId: string,
  weeks: number = 4,
  classId?: string
): Promise<number[]> {
  const trend = await getPerformanceTrend(userId, weeks, classId)
  return trend.map((t) => t.accuracy)
}

/**
 * Teacher: Get class-wide accuracy trend (weekly snapshots)
 */
export async function getClassAccuracyTrend(
  classId: string,
  weeks: number = 4
): Promise<{ timestamp: Date; accuracy: number }[]> {
  const snapshots: { timestamp: Date; accuracy: number }[] = []
  const now = new Date()

  for (let i = weeks - 1; i >= 0; i--) {
    const endDate = new Date(now)
    endDate.setDate(endDate.getDate() - i * 7)
    const startDate = new Date(endDate)
    startDate.setDate(startDate.getDate() - 7)

    const attempts = await prisma.attempt.findMany({
      where: {
        assignment: { classId },
        submittedAt: { gte: startDate, lte: endDate },
      },
    })

    const correct = attempts.filter((a) => a.isCorrect).length
    const accuracy = attempts.length > 0 ? correct / attempts.length : 0
    snapshots.push({ timestamp: endDate, accuracy })
  }

  return snapshots
}

/**
 * Teacher: Get class completion rate trend (weekly)
 */
export async function getClassCompletionTrend(
  classId: string,
  weeks: number = 4
): Promise<{ timestamp: Date; completionRate: number }[]> {
  const snapshots: { timestamp: Date; completionRate: number }[] = []
  const now = new Date()

  const studentIds = await prisma.classMembership.findMany({
    where: { classId, roleInClass: 'STUDENT' },
    select: { userId: true },
  })
  const studentIdSet = new Set(studentIds.map((m) => m.userId))

  for (let i = weeks - 1; i >= 0; i--) {
    const endDate = new Date(now)
    endDate.setDate(endDate.getDate() - i * 7)
    const startDate = new Date(endDate)
    startDate.setDate(startDate.getDate() - 7)

    const assignments = await prisma.assignment.findMany({
      where: {
        classId,
        status: 'PUBLISHED',
        createdAt: { lte: endDate },
      },
      include: {
        questions: {
          include: {
            attempts: {
              where: {
                submittedAt: { gte: startDate, lte: endDate },
              },
              select: { userId: true, isCorrect: true },
            },
          },
        },
      },
    })

    let totalPossible = 0
    let totalCompleted = 0
    for (const assignment of assignments) {
      for (const studentId of Array.from(studentIdSet)) {
        totalPossible++
        const allDone = assignment.questions.every((q) => {
          const studentAttempts = q.attempts.filter((a) => a.userId === studentId)
          return studentAttempts.length > 0 && studentAttempts.some((a) => a.isCorrect)
        })
        if (allDone) totalCompleted++
      }
    }

    const completionRate = totalPossible > 0 ? totalCompleted / totalPossible : 0
    snapshots.push({ timestamp: endDate, completionRate })
  }

  return snapshots
}

/**
 * Teacher: Get class practice frequency (questions per day, last 7 days)
 */
export async function getClassPracticeFrequency(classId: string): Promise<number[]> {
  const values: number[] = []
  const now = new Date()

  for (let i = 6; i >= 0; i--) {
    const endDate = new Date(now)
    endDate.setDate(endDate.getDate() - i)
    endDate.setHours(23, 59, 59, 999)
    const startDate = new Date(endDate)
    startDate.setHours(0, 0, 0, 0)

    const count = await prisma.attempt.count({
      where: {
        assignment: { classId },
        submittedAt: { gte: startDate, lte: endDate },
      },
    })

    values.push(count)
  }

  return values
}


