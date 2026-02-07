/**
 * Enhanced Personalization Engine
 * Generates personalized practice sets based on performance analytics and spaced repetition
 */

import { prisma } from './db'
import { calculateSkillPerformance, getWeakSkills, type SkillPerformance } from './performance-analytics'
import { generateQuestionFromTemplate } from './question-templates'
import { getPersonalizationProfile, type LearningStyle } from './ai/learning-style-detector'
import { callAI, generateCacheKey } from './ai/service'

export interface PersonalizationConfig {
  minQuestionsPerSkill?: number
  maxQuestionsPerSkill?: number
  difficultyAdjustment?: 'auto' | 'fixed'
  baseDifficulty?: number
  includeSpacedRepetition?: boolean
  masteryThreshold?: number
}

const DEFAULT_CONFIG: Required<PersonalizationConfig> = {
  minQuestionsPerSkill: 3,
  maxQuestionsPerSkill: 8,
  difficultyAdjustment: 'auto',
  baseDifficulty: 3,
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
    source: 'weak-skill' | 'spaced-repetition'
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

  // Prioritize skills based on weak skills
  const skillsToPractice = new Map<
    string,
      { skill: any; priority: number; source: 'weak-skill' | 'spaced-repetition'; difficulty: number }
  >()

  // Add weak skills
  for (const weakSkill of weakSkills.slice(0, 5)) {
    // Limit to top 5 weak skills
    const skill = await prisma.skill.findUnique({ where: { id: weakSkill.skillId } })
    if (skill) {
      const difficulty = finalConfig.difficultyAdjustment === 'auto' 
        ? await calculateAdaptiveDifficulty(weakSkill.accuracy, finalConfig.baseDifficulty, userId, weakSkill.skillId, classId)
        : finalConfig.baseDifficulty

      skillsToPractice.set(weakSkill.skillId, {
        skill,
        priority: weakSkill.accuracy < 0.5 ? 3 : 2, // Lower accuracy = higher priority
        source: 'weak-skill',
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
    source: 'weak-skill' | 'spaced-repetition'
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
 * Calculate adaptive difficulty based on performance and AI-powered ZPD
 */
async function calculateAdaptiveDifficulty(
  accuracy: number,
  baseDifficulty: number,
  userId: string,
  skillId: string,
  classId?: string
): Promise<number> {
  // Get learning style profile for ZPD
  try {
    const profile = await getPersonalizationProfile(userId, classId)
    const zpdLevel = profile.difficultyPreference || baseDifficulty

    // Use AI to refine difficulty within ZPD
    const cacheKey = generateCacheKey('zpd-difficulty', { userId, skillId, accuracy, zpdLevel })
    const aiDifficulty = await callAI<{ optimalDifficulty: number }>(
      [
        {
          role: 'system',
          content: 'You are an expert in Zone of Proximal Development (ZPD). Determine optimal difficulty for a student.',
        },
        {
          role: 'user',
          content: `Student accuracy: ${(accuracy * 100).toFixed(1)}%
Current ZPD level: ${zpdLevel}
Base difficulty: ${baseDifficulty}

Determine optimal difficulty (1-5) that challenges but doesn't frustrate. Return JSON with "optimalDifficulty".`,
        },
      ],
      {
        model: 'gpt-4o-mini',
        responseFormat: { type: 'json_object' },
        cacheKey,
        cacheTTL: 3600,
      }
    ).catch(() => null)

    if (aiDifficulty) {
      return Math.max(1, Math.min(5, aiDifficulty.optimalDifficulty))
    }
  } catch (error) {
    console.error('Error calculating AI difficulty:', error)
  }

  // Fallback to rule-based
  return calculateRuleBasedDifficulty(accuracy, baseDifficulty)
}

/**
 * Rule-based difficulty calculation (fallback)
 */
function calculateRuleBasedDifficulty(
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
 * Get optimal learning path using AI
 */
export async function getOptimalLearningPath(
  userId: string,
  classId: string,
  targetSkillIds?: string[]
): Promise<Array<{ skillId: string; skillName: string; order: number; reason: string }>> {
  // Get skill dependencies
  const allSkills = await prisma.skill.findMany({
    where: {
      ...(targetSkillIds && { id: { in: targetSkillIds } }),
      subject: {
        in: await prisma.class.findUnique({ where: { id: classId } }).then((c) => c ? [c.subject] : []),
      },
    },
    include: {
      prerequisites: {
        include: {
          prerequisite: true,
        },
      },
    },
  })

  // Get student performance
  const performance = await calculateSkillPerformance(userId, classId)

  // Use AI to determine optimal path
  const prompt = `Determine optimal learning path for a student.

Skills to learn:
${allSkills.map((s) => 
  `- ${s.name} (ID: ${s.id})${s.prerequisites.length > 0 ? ` - Prerequisites: ${s.prerequisites.map((p) => p.prerequisite.name).join(', ')}` : ''}`
).join('\n')}

Student Performance:
${performance.map((p) => 
  `- ${p.skillName}: ${(p.accuracy * 100).toFixed(1)}% accuracy, ${p.masteryLevel}`
).join('\n')}

Return JSON array of skills in optimal learning order. Each item should have:
- skillId: The skill ID
- skillName: The skill name
- order: Learning order (1, 2, 3, ...)
- reason: Why this order is optimal`

  try {
    const path = await callAI<Array<{ skillId: string; skillName: string; order: number; reason: string }>>(
      [
        {
          role: 'system',
          content: 'You are an expert curriculum designer. Determine optimal learning sequences based on prerequisites and student performance.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      {
        model: 'gpt-4o',
        responseFormat: { type: 'json_object' },
        cacheKey: generateCacheKey('learning-path', { userId, classId, skillIds: targetSkillIds }),
        cacheTTL: 7200, // 2 hours
      }
    )

    // Handle both array and object with array property
    const pathArray = Array.isArray(path) ? path : (path as any).path || []
    return pathArray.sort((a, b) => a.order - b.order)
  } catch (error) {
    console.error('Error getting learning path:', error)
    // Fallback: sort by prerequisites
    return allSkills
      .sort((a, b) => {
        const aHasPrereq = a.prerequisites.length > 0
        const bHasPrereq = b.prerequisites.length > 0
        if (aHasPrereq && !bHasPrereq) return 1
        if (!aHasPrereq && bHasPrereq) return -1
        return 0
      })
      .map((s, i) => ({
        skillId: s.id,
        skillName: s.name,
        order: i + 1,
        reason: 'Prerequisite-based ordering',
      }))
  }
}


