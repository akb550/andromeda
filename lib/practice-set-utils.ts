/**
 * Practice Set Utilities
 * Track progress and analytics for personalized practice sets
 */

import { prisma } from './db'

export interface PracticeSetProgress {
  setId: string
  classId: string
  className?: string
  totalItems: number
  completedItems: number
  completionRate: number
  averageAccuracy: number
  status: 'OPEN' | 'DONE'
  createdAt: Date
  items: Array<{
    itemId: string
    skillId: string
    skillName: string
    questionPrompt: string
    difficulty: number
    completed: boolean
    isCorrect?: boolean
  }>
}

export interface PracticeSetAnalytics {
  totalSets: number
  completedSets: number
  averageAccuracy: number
  skillsPracticed: number
  totalQuestions: number
  averageCompletionTime: number // in minutes
}

/**
 * Get progress for a specific practice set
 */
export async function getPracticeSetProgress(
  setId: string,
  userId: string
): Promise<PracticeSetProgress | null> {
  const practiceSet = await prisma.personalizedSet.findUnique({
    where: { id: setId },
    include: {
      items: {
        include: {
          skill: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      },
      class: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  })

  if (!practiceSet || practiceSet.userId !== userId) {
    return null
  }

  // Note: We don't currently track attempts for practice set items
  // This would require extending the schema or using a different approach
  // For now, we'll return basic progress information

  const totalItems = practiceSet.items.length
  const completedItems = 0 // Would need to track this separately
  const completionRate = totalItems > 0 ? completedItems / totalItems : 0

  const items = practiceSet.items.map((item) => ({
    itemId: item.id,
    skillId: item.skillId,
    skillName: item.skill.name,
    questionPrompt: item.questionPrompt,
    difficulty: item.difficulty,
    completed: false, // Would need to track this
    isCorrect: undefined, // Would need to track this
  }))

  return {
    setId: practiceSet.id,
    classId: practiceSet.classId,
    className: (practiceSet as any).class?.name,
    totalItems,
    completedItems,
    completionRate,
    averageAccuracy: 0, // Would need to track attempts
    status: practiceSet.status as 'OPEN' | 'DONE',
    createdAt: practiceSet.createdAt,
    items,
  }
}

/**
 * Get all practice sets for a user in a class
 */
export async function getAllPracticeSets(
  userId: string,
  classId?: string
): Promise<PracticeSetProgress[]> {
  const practiceSets = await prisma.personalizedSet.findMany({
    where: {
      userId,
      ...(classId && { classId }),
    },
    include: {
      items: {
        include: {
          skill: true,
        },
      },
      class: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  })

  return practiceSets.map((set) => {
    const totalItems = set.items.length
    const completedItems = 0 // Would need to track this
    const completionRate = totalItems > 0 ? completedItems / totalItems : 0

    return {
      setId: set.id,
      classId: set.classId,
      className: (set as any).class?.name,
      totalItems,
      completedItems,
      completionRate,
      averageAccuracy: 0,
      status: set.status as 'OPEN' | 'DONE',
      createdAt: set.createdAt,
      items: set.items.map((item) => ({
        itemId: item.id,
        skillId: item.skillId,
        skillName: item.skill.name,
        questionPrompt: item.questionPrompt,
        difficulty: item.difficulty,
        completed: false,
        isCorrect: undefined,
      })),
    }
  })
}

/**
 * Get practice set analytics for a user
 */
export async function getPracticeSetAnalytics(
  userId: string,
  classId?: string
): Promise<PracticeSetAnalytics> {
  const practiceSets = await prisma.personalizedSet.findMany({
    where: {
      userId,
      ...(classId && { classId }),
    },
    include: {
      items: {
        include: {
          skill: true,
        },
      },
    },
  })

  const totalSets = practiceSets.length
  const completedSets = practiceSets.filter((s) => s.status === 'DONE').length

  // Calculate unique skills practiced
  const skillsSet = new Set<string>()
  let totalQuestions = 0

  for (const set of practiceSets) {
    totalQuestions += set.items.length
    for (const item of set.items) {
      skillsSet.add(item.skillId)
    }
  }

  const skillsPracticed = skillsSet.size
  const averageAccuracy = 0 // Would need to track attempts
  const averageCompletionTime = 0 // Would need to track start/end times

  return {
    totalSets,
    completedSets,
    averageAccuracy,
    skillsPracticed,
    totalQuestions,
    averageCompletionTime,
  }
}

/**
 * Mark a practice set item as completed (would need schema extension to track this)
 * For now, this is a placeholder showing the intended API
 */
export async function markPracticeSetItemComplete(
  itemId: string,
  userId: string,
  isCorrect: boolean
): Promise<void> {
  // This would require adding a PracticeSetAttempt model to the schema
  // For now, we'll leave this as a placeholder
  // The actual completion tracking would look like:
  
  // await prisma.practiceSetAttempt.create({
  //   data: {
  //     itemId,
  //     userId,
  //     isCorrect,
  //     submittedAt: new Date(),
  //   },
  // })
  
  // Then check if all items are complete and mark the set as DONE
  const item = await prisma.personalizedSetItem.findUnique({
    where: { id: itemId },
    include: {
      personalizedSet: true,
    },
  })

  if (!item || item.personalizedSet.userId !== userId) {
    throw new Error('Item not found or unauthorized')
  }

  // Note: Actual implementation would require tracking attempts per item
  // This is a placeholder for the intended functionality
}


