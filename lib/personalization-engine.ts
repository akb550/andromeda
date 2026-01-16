/**
 * Enhanced Personalization Engine
 * Generates personalized practice sets based on performance analytics, focus concepts, and spaced repetition
 */

import { prisma } from './db'
import { calculateSkillPerformance, getWeakSkills, type SkillPerformance } from './performance-analytics'
import { generateQuestionFromTemplate } from './question-templates'

export interface PersonalizationConfig {
  minQuestionsPerSkill?: number
  maxQuestionsPerSkill?: number
  difficultyAdjustment?: 'auto' | 'fixed'
  baseDifficulty?: number
  prioritizeFocusConcepts?: boolean
  includeSpacedRepetition?: boolean
  masteryThreshold?: number
}

const DEFAULT_CONFIG: Required<PersonalizationConfig> = {
  minQuestionsPerSkill: 3,
  maxQuestionsPerSkill: 8,
  difficultyAdjustment: 'auto',
  baseDifficulty: 3,
  prioritizeFocusConcepts: true,
  includeSpacedRepetition: true,
  masteryThreshold: 0.7,
}

/**
 * Generate a personalized practice set for a student
 */
export async function generatePersonalizedSet(
  userId: string,
  classId: string,
  config: PersonalizationConfig = {}
): Promise<{
  setId: string
  items: Array<{
    skillId: string
    questionPrompt: string
    answerKey: string
    difficulty: number
    source: 'weak-skill' | 'focus-concept' | 'spaced-repetition'
  }>
}> {
  const finalConfig = { ...DEFAULT_CONFIG, ...config }

  // Get class personalization settings
  const classSettings = await prisma.classPersonalizationSettings.findUnique({
    where: { classId },
  })

  // Determine requirement type and value
  const requirementType = classSettings?.requirementType || 'QUESTIONS'
  const requirementValue = classSettings?.requirementValue || 15

  // Get weak skills
  const weakSkills = await getWeakSkills(userId, classId)

  // Get focus concepts
  const focusConcepts = await prisma.focusConcept.findMany({
    where: {
      userId,
      classId,
    },
    include: {
      skill: true,
    },
    orderBy: {
      priority: 'desc',
    },
  })

  // Get spaced repetition items due for review
  let spacedRepetitionItems: Array<{
    skillId: string
    skill: any
    difficulty: number
  }> = []

  if (finalConfig.includeSpacedRepetition && classSettings?.enableSpacedRepetition) {
    const dueItems = await prisma.spacedRepetitionItem.findMany({
      where: {
        userId,
        classId,
        nextReviewAt: {
          lte: new Date(),
        },
      },
      include: {
        skill: true,
      },
    })

    spacedRepetitionItems = dueItems.map((item) => ({
      skillId: item.skillId,
      skill: item.skill,
      difficulty: 3, // Default difficulty for reviews
    }))
  }

  // Prioritize skills based on focus concepts and weak skills
  const skillsToPractice = new Map<
    string,
    { skill: any; priority: number; source: 'weak-skill' | 'focus-concept' | 'spaced-repetition'; difficulty: number }
  >()

  // Add weak skills
  for (const weakSkill of weakSkills.slice(0, 5)) {
    // Limit to top 5 weak skills
    const skill = await prisma.skill.findUnique({ where: { id: weakSkill.skillId } })
    if (skill) {
      const difficulty = finalConfig.difficultyAdjustment === 'auto' 
        ? calculateAdaptiveDifficulty(weakSkill.accuracy, finalConfig.baseDifficulty)
        : finalConfig.baseDifficulty

      skillsToPractice.set(weakSkill.skillId, {
        skill,
        priority: weakSkill.accuracy < 0.5 ? 3 : 2, // Lower accuracy = higher priority
        source: 'weak-skill',
        difficulty,
      })
    }
  }

  // Add focus concepts (higher priority if enabled)
  if (finalConfig.prioritizeFocusConcepts) {
    for (const concept of focusConcepts.slice(0, 5)) {
      // Limit to top 5 focus concepts
      const existing = skillsToPractice.get(concept.skillId)
      let priority = concept.priority
      let difficulty = finalConfig.baseDifficulty

      if (existing) {
        priority = concept.priority + existing.priority
      }

      // Calculate difficulty based on performance if auto-adjustment is enabled
      if (finalConfig.difficultyAdjustment === 'auto') {
        try {
          const performance = await calculateSkillPerformance(userId, classId, concept.skillId)
          const skillPerf = performance.find((p) => p.skillId === concept.skillId)
          if (skillPerf) {
            difficulty = calculateAdaptiveDifficulty(skillPerf.accuracy, finalConfig.baseDifficulty)
          }
        } catch (error) {
          console.error('Error calculating skill performance for focus concept:', error)
        }
      }

      skillsToPractice.set(concept.skillId, {
        skill: concept.skill,
        priority,
        source: 'focus-concept',
        difficulty,
      })
    }
  }

  // Add spaced repetition items
  for (const item of spacedRepetitionItems) {
    if (!skillsToPractice.has(item.skillId)) {
      skillsToPractice.set(item.skillId, {
        skill: item.skill,
        priority: 1,
        source: 'spaced-repetition',
        difficulty: item.difficulty,
      })
    }
  }

  // If no skills found, use all skills from recent assignments
  if (skillsToPractice.size === 0) {
    const recentAssignments = await prisma.assignment.findMany({
      where: {
        classId,
        status: 'PUBLISHED',
      },
      include: {
        assignmentSkills: {
          include: {
            skill: true,
          },
        },
      },
      take: 3,
      orderBy: {
        createdAt: 'desc',
      },
    })

    for (const assignment of recentAssignments) {
      for (const as of assignment.assignmentSkills) {
        if (!skillsToPractice.has(as.skillId)) {
          skillsToPractice.set(as.skillId, {
            skill: as.skill,
            priority: 1,
            source: 'weak-skill',
            difficulty: finalConfig.baseDifficulty,
          })
        }
      }
    }
  }

  // Sort by priority and generate questions
  const sortedSkills = Array.from(skillsToPractice.values()).sort(
    (a, b) => b.priority - a.priority
  )

  // Calculate question distribution
  const totalQuestions = requirementType === 'QUESTIONS' 
    ? requirementValue 
    : Math.ceil(requirementValue / 3) // Assume ~3 minutes per question

  const questionsPerSkill = Math.max(
    finalConfig.minQuestionsPerSkill,
    Math.min(finalConfig.maxQuestionsPerSkill, Math.floor(totalQuestions / sortedSkills.length) || finalConfig.minQuestionsPerSkill)
  )

  // Generate practice set items
  const items: Array<{
    skillId: string
    questionPrompt: string
    answerKey: string
    difficulty: number
    source: 'weak-skill' | 'focus-concept' | 'spaced-repetition'
  }> = []

  for (const skillData of sortedSkills.slice(0, Math.ceil(totalQuestions / finalConfig.minQuestionsPerSkill))) {
    for (let i = 0; i < questionsPerSkill && items.length < totalQuestions; i++) {
      const question = generateQuestionFromTemplate(
        skillData.skill.name,
        skillData.skill.subject,
        skillData.difficulty
      )

      if (question) {
        items.push({
          skillId: skillData.skill.id,
          questionPrompt: question.prompt,
          answerKey: JSON.stringify(question.answerKey),
          difficulty: skillData.difficulty,
          source: skillData.source,
        })
      }
    }
  }

  // Check for existing open set
  const existingSet = await prisma.personalizedSet.findFirst({
    where: {
      classId,
      userId,
      status: 'OPEN',
    },
  })

  let setId: string

  if (existingSet) {
    // Update existing set
    await prisma.personalizedSetItem.deleteMany({
      where: { setId: existingSet.id },
    })

    // Update requirement value
    await prisma.personalizedSet.update({
      where: { id: existingSet.id },
      data: {
        requirementValue: totalQuestions,
      },
    })

    setId = existingSet.id
  } else {
    // Create new set
    const newSet = await prisma.personalizedSet.create({
      data: {
        classId,
        userId,
        requirementType,
        requirementValue: totalQuestions,
        status: 'OPEN',
      },
    })
    setId = newSet.id
  }

  // Create set items
  for (const item of items) {
    await prisma.personalizedSetItem.create({
      data: {
        setId,
        skillId: item.skillId,
        questionPrompt: item.questionPrompt,
        answerKey: item.answerKey,
        difficulty: item.difficulty,
      },
    })
  }

  return {
    setId,
    items,
  }
}

/**
 * Calculate adaptive difficulty based on performance
 */
function calculateAdaptiveDifficulty(
  accuracy: number,
  baseDifficulty: number
): number {
  // Adjust difficulty based on accuracy
  // Lower accuracy -> easier questions, higher accuracy -> harder questions
  if (accuracy < 0.4) {
    return Math.max(1, baseDifficulty - 2) // Much easier
  } else if (accuracy < 0.6) {
    return Math.max(1, baseDifficulty - 1) // Easier
  } else if (accuracy > 0.9) {
    return Math.min(5, baseDifficulty + 1) // Harder
  }
  return baseDifficulty
}

/**
 * Update focus concepts based on performance
 */
export async function updateFocusConcepts(
  userId: string,
  classId: string
): Promise<void> {
  const weakSkills = await getWeakSkills(userId, classId)

  // Remove old focus concepts
  await prisma.focusConcept.deleteMany({
    where: {
      userId,
      classId,
    },
  })

  // Add new focus concepts based on weak skills
  for (const weakSkill of weakSkills.slice(0, 10)) {
    // Limit to top 10 weak skills
    const priority = weakSkill.accuracy < 0.3 ? 3 : weakSkill.accuracy < 0.5 ? 2 : 1

    await prisma.focusConcept.upsert({
      where: {
        userId_classId_skillId: {
          userId,
          classId,
          skillId: weakSkill.skillId,
        },
      },
      create: {
        userId,
        classId,
        skillId: weakSkill.skillId,
        priority,
      },
      update: {
        priority,
      },
    })
  }
}

