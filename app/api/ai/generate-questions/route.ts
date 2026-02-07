import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { generateQuestionsWithAI } from '@/lib/ai/question-generator'
import { generateQuestionFromTemplate } from '@/lib/question-templates'
import { prisma } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { skillSelections, useAI = true } = body

    if (!skillSelections || !Array.isArray(skillSelections)) {
      return NextResponse.json(
        { error: 'Invalid skill selections' },
        { status: 400 }
      )
    }

    const questions: {
      prompt: string
      type: string
      choices: string | null
      answerKey: string
      skillId: string
      difficulty: number
    }[] = []

    for (const selection of skillSelections) {
      const skill = await prisma.skill.findUnique({
        where: { id: selection.skillId },
      })

      if (!skill) continue

      if (useAI) {
        try {
          const aiQuestions = await generateQuestionsWithAI({
            skillId: selection.skillId,
            count: selection.count || 5,
            difficulty: selection.difficulty || 3,
            topicFocus: selection.topicFocus,
            customPrompt: selection.customPrompt,
          })

          for (const q of aiQuestions) {
            questions.push({
              prompt: q.prompt,
              type: q.type,
              choices: q.choices ? JSON.stringify(q.choices) : null,
              answerKey: JSON.stringify(q.answerKey),
              skillId: skill.id,
              difficulty: q.difficulty,
            })
          }
        } catch (aiError) {
          console.error('AI generation failed, falling back to templates:', aiError)
          for (let i = 0; i < (selection.count || 5); i++) {
            const question = generateQuestionFromTemplate(
              skill.name,
              skill.subject,
              selection.difficulty || 3
            )
            if (question) {
              questions.push({
                prompt: question.prompt,
                type: 'SHORT',
                choices: question.choices ? JSON.stringify(question.choices) : null,
                answerKey: JSON.stringify(question.answerKey),
                skillId: skill.id,
                difficulty: selection.difficulty || 3,
              })
            }
          }
        }
      } else {
        for (let i = 0; i < (selection.count || 5); i++) {
          const question = generateQuestionFromTemplate(
            skill.name,
            skill.subject,
            selection.difficulty || 3
          )
          if (question) {
            questions.push({
              prompt: question.prompt,
              type: 'SHORT',
              choices: question.choices ? JSON.stringify(question.choices) : null,
              answerKey: JSON.stringify(question.answerKey),
              skillId: skill.id,
              difficulty: selection.difficulty || 3,
            })
          }
        }
      }
    }

    return NextResponse.json({ questions })
  } catch (error) {
    console.error('Generate questions error:', error)
    return NextResponse.json(
      { error: 'Failed to generate questions' },
      { status: 500 }
    )
  }
}
