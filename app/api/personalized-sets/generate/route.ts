import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { generateQuestionFromTemplate } from '@/lib/question-templates'

const MASTERY_THRESHOLD = 0.7 // 70%
const QUESTIONS_PER_SKILL = 5

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { assignmentId, classId } = await request.json()

    if (!assignmentId || !classId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Get assignment with questions and attempts
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        questions: {
          include: {
            attempts: {
              where: { userId: session.id },
            },
            skill: true,
          },
        },
      },
    })

    if (!assignment) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      )
    }

    // Calculate mastery per skill
    const skillAccuracy: Record<string, { correct: number; total: number }> = {}

    for (const question of assignment.questions) {
      const skillId = question.skillId
      if (!skillAccuracy[skillId]) {
        skillAccuracy[skillId] = { correct: 0, total: 0 }
      }

      const lastAttempt = question.attempts[0]
      if (lastAttempt) {
        skillAccuracy[skillId].total++
        if (lastAttempt.isCorrect) {
          skillAccuracy[skillId].correct++
        }
      }
    }

    // Find skills below threshold
    const weakSkills: string[] = []
    for (const [skillId, stats] of Object.entries(skillAccuracy)) {
      if (stats.total > 0) {
        const accuracy = stats.correct / stats.total
        if (accuracy < MASTERY_THRESHOLD) {
          weakSkills.push(skillId)
        }
      }
    }

    if (weakSkills.length === 0) {
      return NextResponse.json({ message: 'No practice needed' })
    }

    // Get skill details
    const skills = await prisma.skill.findMany({
      where: { id: { in: weakSkills } },
    })

    // Check for existing open set
    const existingSet = await prisma.personalizedSet.findFirst({
      where: {
        classId,
        userId: session.id,
        status: 'OPEN',
      },
    })

    if (existingSet) {
      // Update existing set
      await prisma.personalizedSetItem.deleteMany({
        where: { setId: existingSet.id },
      })

      // Generate questions for weak skills
      const items = []
      for (const skill of skills) {
        for (let i = 0; i < QUESTIONS_PER_SKILL; i++) {
          const question = generateQuestionFromTemplate(
            skill.name,
            skill.subject,
            3 // Medium difficulty
          )

          if (question) {
            const item = await prisma.personalizedSetItem.create({
              data: {
                setId: existingSet.id,
                skillId: skill.id,
                questionPrompt: question.prompt,
                answerKey: JSON.stringify(question.answerKey),
                difficulty: 3,
              },
            })
            items.push(item)
          }
        }
      }

      return NextResponse.json({ set: existingSet, items })
    }

    // Create new set
    const personalizedSet = await prisma.personalizedSet.create({
      data: {
        classId,
        userId: session.id,
        requirementType: 'QUESTIONS',
        requirementValue: weakSkills.length * QUESTIONS_PER_SKILL,
      },
    })

    // Generate questions for weak skills
    const items = []
    for (const skill of skills) {
      for (let i = 0; i < QUESTIONS_PER_SKILL; i++) {
        const question = generateQuestionFromTemplate(
          skill.name,
          skill.subject,
          3
        )

        if (question) {
          const item = await prisma.personalizedSetItem.create({
            data: {
              setId: personalizedSet.id,
              skillId: skill.id,
              questionPrompt: question.prompt,
              answerKey: JSON.stringify(question.answerKey),
              difficulty: 3,
            },
          })
          items.push(item)
        }
      }
    }

    return NextResponse.json({ set: personalizedSet, items })
  } catch (error) {
    console.error('Generate personalized set error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

