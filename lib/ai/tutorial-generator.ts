/**
 * AI-Powered Tutorial Generator
 * Dynamic content generation with personalized paths
 */

import { prisma } from '../db'
import { callAI, generateCacheKey, streamAI } from './service'
import { getPersonalizationProfile, type LearningStyle } from './learning-style-detector'

export interface TutorialStep {
  title: string
  content: string
  type: 'explain' | 'example' | 'practice' | 'check'
  order: number
}

export interface TutorialContent {
  title: string
  description: string
  steps: TutorialStep[]
  estimatedTime: number // minutes
  prerequisites?: string[]
}

/**
 * Generate tutorial for a skill
 */
export async function generateTutorial(
  skillId: string,
  userId?: string,
  classId?: string
): Promise<TutorialContent> {
  // Get skill info
  // Note: Prerequisites relation needs Prisma client regeneration
  const skill = await prisma.skill.findUnique({
    where: { id: skillId },
  })
  
  // Get prerequisites separately
  const prerequisites = await (prisma as any).skillDependency?.findMany({
    where: { skillId },
    include: {
      prerequisite: true,
    },
  }) || []

  if (!skill) {
    throw new Error('Skill not found')
  }

  // Get learning style if user provided
  let learningStyle: LearningStyle | undefined
  if (userId && classId) {
    learningStyle = await getPersonalizationProfile(userId, classId).catch(() => undefined)
  }

  // Check cache
  const cacheKey = generateCacheKey('tutorial', {
    skillId,
    learningStyle: learningStyle?.stepByStepPreference || 0.5,
  })

    try {
      // Note: Prisma client needs to be regenerated after schema changes
      // Run: npx prisma generate
      const cached = await (prisma as any).aITutorialCache?.findUnique({
        where: {
          skillId_learningStyle: {
            skillId,
            learningStyle: learningStyle ? JSON.stringify(learningStyle) : null,
          },
        },
      })

    if (cached && cached.expiresAt > new Date()) {
      return JSON.parse(cached.content) as TutorialContent
    }
  } catch (error) {
    // Cache miss or error, continue to generate
  }

  // Build prompt
  const learningStyleInfo = learningStyle
    ? `
Student Learning Style:
- Visual preference: ${(learningStyle.visualPreference * 100).toFixed(0)}%
- Textual preference: ${(learningStyle.textualPreference * 100).toFixed(0)}%
- Step-by-step preference: ${(learningStyle.stepByStepPreference * 100).toFixed(0)}%
- Pace preference: ${learningStyle.pacePreference}
`
    : ''

  const prerequisitesInfo = prerequisites.length > 0
    ? `\nPrerequisites: ${prerequisites.map((p: any) => p.prerequisite?.name || 'Unknown').join(', ')}`
    : ''

  const prompt = `Generate an interactive tutorial for the skill: "${skill.name}"

Subject: ${skill.subject}
${skill.description ? `Description: ${skill.description}` : ''}${prerequisitesInfo}${learningStyleInfo}

Requirements:
1. Create 4-6 tutorial steps
2. Steps should follow: Explain -> Example -> Practice -> Check pattern
3. ${learningStyle?.stepByStepPreference && learningStyle.stepByStepPreference > 0.7
    ? 'Use detailed step-by-step explanations'
    : 'Use more holistic explanations'}
4. ${learningStyle?.visualPreference && learningStyle.visualPreference > 0.6
    ? 'Include visual descriptions and diagrams where applicable'
    : 'Focus on textual explanations'}
5. Include practice questions to reinforce learning
6. Use markdown for formatting and math (e.g., $x^2$ for math)

Return JSON with:
- title: Engaging tutorial title
- description: 1-2 sentence overview
- steps: Array of steps, each with:
  - title: Step title
  - content: Step content (markdown supported)
  - type: "explain", "example", "practice", or "check"
  - order: Step order (1, 2, 3, ...)
- estimatedTime: Estimated completion time in minutes
- prerequisites: Array of prerequisite skill names (if any)`

  try {
    const tutorial = await callAI<TutorialContent>(
      [
        {
          role: 'system',
          content: 'You are an expert curriculum designer and educator. Create engaging, pedagogically sound tutorials. Output only valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      {
        model: 'gpt-4o',
        responseFormat: { type: 'json_object' },
        maxTokens: 4000,
        cacheKey,
        cacheTTL: 604800, // 7 days
      }
    )

    // Validate and enhance
    if (!tutorial.steps || tutorial.steps.length === 0) {
      throw new Error('Invalid tutorial structure')
    }

    // Sort steps by order
    tutorial.steps.sort((a, b) => a.order - b.order)

    // Save to cache
    try {
      // Note: Prisma client needs to be regenerated after schema changes
      // Run: npx prisma generate
      await (prisma as any).aITutorialCache?.upsert({
        where: {
          skillId_learningStyle: {
            skillId,
            learningStyle: learningStyle ? JSON.stringify(learningStyle) : null,
          },
        },
        create: {
          skillId,
          learningStyle: learningStyle ? JSON.stringify(learningStyle) : null,
          content: JSON.stringify(tutorial),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        },
        update: {
          content: JSON.stringify(tutorial),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      })
    } catch (error) {
      console.error('Error caching tutorial:', error)
    }

    return tutorial
  } catch (error) {
    console.error('Error generating tutorial:', error)
    // Fallback to basic tutorial
    return generateFallbackTutorial(skill)
  }
}

/**
 * Generate tutorial with streaming (for long content)
 */
export async function generateTutorialStream(
  skillId: string,
  userId?: string,
  classId?: string
): Promise<ReadableStream<string>> {
  const skill = await prisma.skill.findUnique({
    where: { id: skillId },
  })

  if (!skill) {
    throw new Error('Skill not found')
  }

  const learningStyle = userId && classId
    ? await getPersonalizationProfile(userId, classId).catch(() => undefined)
    : undefined

  const prompt = `Generate a comprehensive tutorial for "${skill.name}" in ${skill.subject}.

${skill.description ? `Description: ${skill.description}` : ''}
${learningStyle ? `Learning style: Step-by-step preference ${(learningStyle.stepByStepPreference * 100).toFixed(0)}%` : ''}

Create a detailed tutorial with explanations, examples, and practice. Use markdown formatting.`

  return streamAI(
    [
      {
        role: 'system',
        content: 'You are an expert educator. Generate comprehensive, well-structured tutorials.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    {
      model: 'gpt-4o',
      maxTokens: 4000,
    }
  )
}

/**
 * Generate personalized tutorial path
 */
export async function generatePersonalizedTutorialPath(
  userId: string,
  classId: string,
  targetSkillId: string
): Promise<Array<{ skillId: string; skillName: string; tutorial: TutorialContent }>> {
  // Get skill dependencies
  const targetSkill = await prisma.skill.findUnique({
    where: { id: targetSkillId },
  })
  
  // Get prerequisites separately
  const skillPrerequisites = await (prisma as any).skillDependency?.findMany({
    where: { skillId: targetSkillId },
    include: {
      prerequisite: true,
    },
  }) || []

  if (!targetSkill) {
    throw new Error('Skill not found')
  }

  // Get user performance to determine which prerequisites need tutorials
  const { calculateSkillPerformance } = await import('../performance-analytics')
  const performance = await calculateSkillPerformance(userId, classId)
  const performanceMap = new Map(performance.map((p) => [p.skillId, p]))

  // Build path: prerequisites first, then target skill
  const path: Array<{ skillId: string; skillName: string }> = []

  // Add prerequisites that need work
  for (const prereq of skillPrerequisites) {
    const prereqId = prereq.prerequisiteId || prereq.prerequisite?.id
    const prereqName = prereq.prerequisite?.name
    if (prereqId && prereqName) {
      const perf = performanceMap.get(prereqId)
      if (!perf || perf.masteryLevel === 'needs-work' || perf.masteryLevel === 'developing') {
        path.push({
          skillId: prereqId,
          skillName: prereqName,
        })
      }
    }
  }

  // Add target skill
  path.push({
    skillId: targetSkillId,
    skillName: targetSkill.name,
  })

  // Generate tutorials for each skill in path
  const tutorials: Array<{ skillId: string; skillName: string; tutorial: TutorialContent }> = []

  for (const skill of path) {
    const tutorial = await generateTutorial(skill.skillId, userId, classId)
    tutorials.push({
      skillId: skill.skillId,
      skillName: skill.skillName,
      tutorial,
    })
  }

  return tutorials
}

/**
 * Fallback tutorial generation
 */
function generateFallbackTutorial(skill: any): TutorialContent {
  return {
    title: `Introduction to ${skill.name}`,
    description: `Learn the fundamentals of ${skill.name} in ${skill.subject}.`,
    steps: [
      {
        title: 'Overview',
        content: `This tutorial covers ${skill.name}. ${skill.description || ''}`,
        type: 'explain',
        order: 1,
      },
      {
        title: 'Key Concepts',
        content: 'Understand the main concepts and principles.',
        type: 'explain',
        order: 2,
      },
      {
        title: 'Example',
        content: 'Work through a step-by-step example.',
        type: 'example',
        order: 3,
      },
      {
        title: 'Practice',
        content: 'Try solving practice problems to reinforce your understanding.',
        type: 'practice',
        order: 4,
      },
      {
        title: 'Check Your Understanding',
        content: 'Test your knowledge with a quick check.',
        type: 'check',
        order: 5,
      },
    ],
    estimatedTime: 15,
  }
}

