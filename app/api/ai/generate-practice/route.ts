import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { generatePracticeQuestionsForSkills } from '@/lib/ai/practice-generator'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { classId, skillIds, questionsPerSkill = 3 } = await request.json()

    if (!classId || !skillIds || !Array.isArray(skillIds)) {
      return NextResponse.json(
        { error: 'Missing required fields: classId and skillIds' },
        { status: 400 }
      )
    }

    const questions = await generatePracticeQuestionsForSkills(
      session.id,
      classId,
      skillIds,
      questionsPerSkill
    )

    return NextResponse.json({ questions })
  } catch (error) {
    console.error('Error generating practice questions:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

