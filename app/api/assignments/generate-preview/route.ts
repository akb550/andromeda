import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { generateQuestionFromTemplate } from '@/lib/question-templates'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { skillSelections } = await request.json()

    if (!skillSelections || !Array.isArray(skillSelections)) {
      return NextResponse.json(
        { error: 'Invalid skill selections' },
        { status: 400 }
      )
    }

    const questions: any[] = []

    for (const selection of skillSelections) {
      const skill = await prisma.skill.findUnique({
        where: { id: selection.skillId },
      })

      if (!skill) continue

      for (let i = 0; i < selection.count; i++) {
        const question = generateQuestionFromTemplate(
          skill.name,
          skill.subject,
          selection.difficulty || 3
        )

        if (question) {
          questions.push({
            prompt: question.prompt,
            type: 'SHORT', // MVP: default to short answer
            choices: question.choices ? JSON.stringify(question.choices) : null,
            answerKey: JSON.stringify(question.answerKey),
            skillId: skill.id,
            difficulty: selection.difficulty || 3,
          })
        }
      }
    }

    return NextResponse.json({ questions })
  } catch (error) {
    console.error('Generate preview error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

