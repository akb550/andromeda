/**
 * Assignment Management Utilities
 * Helper functions for assignment analytics, progress tracking, and management
 */

import { prisma } from './db'

export interface AssignmentProgress {
  assignmentId: string
  title: string
  totalQuestions: number
  completedQuestions: number
  completionRate: number
  averageAccuracy: number
  status: 'not-started' | 'in-progress' | 'completed'
  lastActivity?: Date
}

export interface StudentAssignmentStats {
  studentId: string
  studentName: string
  completionRate: number
  averageAccuracy: number
  attemptsCount: number
  lastActivity?: Date
}

/**
 * Get assignment progress for a specific student
 */
export async function getAssignmentProgress(
  assignmentId: string,
  userId: string
): Promise<AssignmentProgress | null> {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: {
      questions: {
        include: {
          attempts: {
            where: { userId },
            orderBy: { submittedAt: 'desc' },
          },
        },
      },
    },
  })

  if (!assignment) return null

  const totalQuestions = assignment.questions.length
  let completedQuestions = 0
  let correctAttempts = 0
  let totalAttempts = 0
  let lastActivity: Date | undefined

  for (const question of assignment.questions) {
    const lastAttempt = question.attempts[0]
    if (lastAttempt) {
      completedQuestions++
      if (lastAttempt.isCorrect) {
        correctAttempts++
      }
      totalAttempts++

      if (!lastActivity || lastAttempt.submittedAt > lastActivity) {
        lastActivity = lastAttempt.submittedAt
      }
    }
  }

  const completionRate = totalQuestions > 0 ? completedQuestions / totalQuestions : 0
  const averageAccuracy = totalAttempts > 0 ? correctAttempts / totalAttempts : 0

  let status: 'not-started' | 'in-progress' | 'completed' = 'not-started'
  if (completionRate === 1) {
    status = 'completed'
  } else if (completionRate > 0) {
    status = 'in-progress'
  }

  return {
    assignmentId: assignment.id,
    title: assignment.title,
    totalQuestions,
    completedQuestions,
    completionRate,
    averageAccuracy,
    status,
    lastActivity,
  }
}

/**
 * Get all assignments progress for a student in a class
 */
export async function getAllAssignmentProgress(
  userId: string,
  classId: string
): Promise<AssignmentProgress[]> {
  const assignments = await prisma.assignment.findMany({
    where: {
      classId,
      status: 'PUBLISHED',
    },
    include: {
      questions: {
        include: {
          attempts: {
            where: { userId },
            orderBy: { submittedAt: 'desc' },
          },
        },
      },
    },
    orderBy: {
      dueAt: 'desc',
    },
  })

  const progress: AssignmentProgress[] = []

  for (const assignment of assignments) {
    const totalQuestions = assignment.questions.length
    let completedQuestions = 0
    let correctAttempts = 0
    let totalAttempts = 0
    let lastActivity: Date | undefined

    for (const question of assignment.questions) {
      const lastAttempt = question.attempts[0]
      if (lastAttempt) {
        completedQuestions++
        if (lastAttempt.isCorrect) {
          correctAttempts++
        }
        totalAttempts++

        if (!lastActivity || lastAttempt.submittedAt > lastActivity) {
          lastActivity = lastAttempt.submittedAt
        }
      }
    }

    const completionRate = totalQuestions > 0 ? completedQuestions / totalQuestions : 0
    const averageAccuracy = totalAttempts > 0 ? correctAttempts / totalAttempts : 0

    let status: 'not-started' | 'in-progress' | 'completed' = 'not-started'
    if (completionRate === 1) {
      status = 'completed'
    } else if (completionRate > 0) {
      status = 'in-progress'
    }

    progress.push({
      assignmentId: assignment.id,
      title: assignment.title,
      totalQuestions,
      completedQuestions,
      completionRate,
      averageAccuracy,
      status,
      lastActivity,
    })
  }

  return progress
}

/**
 * Get statistics for all students on an assignment (for teachers)
 */
export async function getAssignmentStudentStats(
  assignmentId: string
): Promise<StudentAssignmentStats[]> {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: {
      class: {
        include: {
          memberships: {
            where: {
              roleInClass: 'STUDENT',
            },
            include: {
              user: true,
            },
          },
        },
      },
      questions: {
        include: {
          attempts: {
            include: {
              user: true,
            },
          },
        },
      },
    },
  })

  if (!assignment) return []

  const stats: StudentAssignmentStats[] = []

  for (const membership of assignment.class.memberships) {
    const student = membership.user
    const totalQuestions = assignment.questions.length

    let completedQuestions = 0
    let correctAttempts = 0
    let totalAttempts = 0
    let lastActivity: Date | undefined

    for (const question of assignment.questions) {
      const studentAttempts = question.attempts.filter((a) => a.userId === student.id)
      const lastAttempt = studentAttempts[0]

      if (lastAttempt) {
        completedQuestions++
        if (lastAttempt.isCorrect) {
          correctAttempts++
        }
        totalAttempts++

        if (!lastActivity || lastAttempt.submittedAt > lastActivity) {
          lastActivity = lastAttempt.submittedAt
        }
      }
    }

    const completionRate = totalQuestions > 0 ? completedQuestions / totalQuestions : 0
    const averageAccuracy = totalAttempts > 0 ? correctAttempts / totalAttempts : 0

    stats.push({
      studentId: student.id,
      studentName: student.name,
      completionRate,
      averageAccuracy,
      attemptsCount: totalAttempts,
      lastActivity,
    })
  }

  return stats.sort((a, b) => b.completionRate - a.completionRate)
}

/**
 * Get assignment analytics for teachers
 */
export async function getAssignmentAnalytics(assignmentId: string): Promise<{
  totalStudents: number
  completionRate: number
  averageAccuracy: number
  questionStats: Array<{
    questionId: string
    prompt: string
    accuracy: number
    attemptsCount: number
  }>
}> {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: {
      class: {
        include: {
          memberships: {
            where: {
              roleInClass: 'STUDENT',
            },
          },
        },
      },
      questions: {
        include: {
          attempts: true,
        },
      },
    },
  })

  if (!assignment) {
    throw new Error('Assignment not found')
  }

  const totalStudents = assignment.class.memberships.length
  const totalQuestions = assignment.questions.length

  let completedAssignments = 0
  let totalAccuracy = 0
  let accuracyCount = 0

  const questionStats: Array<{
    questionId: string
    prompt: string
    accuracy: number
    attemptsCount: number
  }> = []

  // Calculate per-question stats
  for (const question of assignment.questions) {
    const attempts = question.attempts
    const correctAttempts = attempts.filter((a) => a.isCorrect).length
    const accuracy = attempts.length > 0 ? correctAttempts / attempts.length : 0

    questionStats.push({
      questionId: question.id,
      prompt: question.prompt,
      accuracy,
      attemptsCount: attempts.length,
    })
  }

  // Calculate overall completion
  for (const membership of assignment.class.memberships) {
    const studentId = membership.userId
    let completed = 0

    for (const question of assignment.questions) {
      const studentAttempts = question.attempts.filter((a) => a.userId === studentId)
      if (studentAttempts.length > 0 && studentAttempts[0].isCorrect) {
        completed++
      }
    }

    if (completed === totalQuestions) {
      completedAssignments++
    }

    // Calculate student accuracy
    let studentCorrect = 0
    let studentTotal = 0
    for (const question of assignment.questions) {
      const studentAttempts = question.attempts.filter((a) => a.userId === studentId)
      if (studentAttempts.length > 0) {
        studentTotal++
        if (studentAttempts[0].isCorrect) {
          studentCorrect++
        }
      }
    }

    if (studentTotal > 0) {
      totalAccuracy += studentCorrect / studentTotal
      accuracyCount++
    }
  }

  const completionRate = totalStudents > 0 ? completedAssignments / totalStudents : 0
  const averageAccuracy = accuracyCount > 0 ? totalAccuracy / accuracyCount : 0

  return {
    totalStudents,
    completionRate,
    averageAccuracy,
    questionStats,
  }
}

/**
 * Check if assignment has missing work (past due date and not completed)
 */
export async function hasMissingWork(
  userId: string,
  classId?: string
): Promise<boolean> {
  const now = new Date()

  const assignments = await prisma.assignment.findMany({
    where: {
      ...(classId && { classId }),
      status: 'PUBLISHED',
      dueAt: {
        lt: now,
      },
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

  for (const assignment of assignments) {
    const totalQuestions = assignment.questions.length
    let completedQuestions = 0

    for (const question of assignment.questions) {
      const lastAttempt = question.attempts[0]
      if (lastAttempt && lastAttempt.isCorrect) {
        completedQuestions++
      }
    }

    if (completedQuestions < totalQuestions) {
      return true // Found at least one incomplete assignment
    }
  }

  return false
}


