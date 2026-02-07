import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { getAllAssignmentProgress, hasMissingWork } from '@/lib/assignment-utils'
import OpenAI from 'openai'

export const maxDuration = 60

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export async function POST(req: NextRequest) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { message, classId, conversationHistory } = body

    if (!message) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      )
    }

    if (!classId) {
      return NextResponse.json(
        { error: 'classId is required' },
        { status: 400 }
      )
    }

    const class_ = await prisma.class.findUnique({
      where: { id: classId },
      include: {
        memberships: {
          where: { roleInClass: 'STUDENT' },
          include: { user: true },
        },
        assignments: {
          where: { status: 'PUBLISHED' },
          include: {
            questions: {
              include: { attempts: true, skill: true },
            },
          },
        },
      },
    })

    if (!class_) {
      return NextResponse.json({ error: 'Class not found' }, { status: 404 })
    }

    const students = class_.memberships.map((m) => m.user)

    const skillDifficulty = new Map<
      string,
      { skillName: string; mastery: number; studentCount: number }
    >()

    for (const assignment of class_.assignments) {
      for (const question of assignment.questions) {
        const skillId = question.skillId
        const skillName = question.skill?.name || 'Unknown'

        if (!skillDifficulty.has(skillId)) {
          skillDifficulty.set(skillId, {
            skillName,
            mastery: 0,
            studentCount: 0,
          })
        }

        const skill = skillDifficulty.get(skillId)!
        const total = question.attempts.length
        const correct = question.attempts.filter((a) => a.isCorrect).length
        skill.mastery = total > 0 ? correct / total : 0
        skill.studentCount = new Set(question.attempts.map((a) => a.userId)).size
      }
    }

    const skillSummary = Array.from(skillDifficulty.entries())
      .map(([id, d]) => ({ skillId: id, ...d }))
      .filter((s) => s.mastery < 0.8)
      .sort((a, b) => a.mastery - b.mastery)
      .slice(0, 10)

    const studentsAtRisk: Array<{
      name: string
      completionRate: number
      accuracy: number
      missingWork: boolean
    }> = []

    for (const student of students) {
      const progress = await getAllAssignmentProgress(student.id, classId)
      const completed = progress.filter((p) => p.status === 'completed').length
      const total = progress.length
      const completionRate = total > 0 ? completed / total : 0
      const accuracy =
        progress.length > 0
          ? progress.reduce((sum, p) => sum + p.averageAccuracy, 0) / progress.length
          : 0
      const missing = await hasMissingWork(student.id, classId)

      if (completionRate < 0.7 || accuracy < 0.6 || missing) {
        studentsAtRisk.push({
          name: student.name,
          completionRate,
          accuracy,
          missingWork: missing,
        })
      }
    }

    const classContext = `
Class: ${class_.name}
Subject: ${class_.subject}
Students: ${students.length}
Students at risk: ${studentsAtRisk.length}

Skills needing attention:
${skillSummary.map((s) => `- ${s.skillName}: ${Math.round(s.mastery * 100)}% mastery`).join('\n')}

Students at risk:
${studentsAtRisk.map((s) => `- ${s.name}: ${Math.round(s.completionRate * 100)}% completion, ${Math.round(s.accuracy * 100)}% accuracy${s.missingWork ? ', missing work' : ''}`).join('\n')}
`

    const systemPrompt = `You are an AI teaching assistant for educators. You help teachers with:
- Understanding why students might be struggling on specific skills
- Suggesting remediation activities and mini-lessons
- Explaining concepts for lesson planning
- Identifying patterns in class performance

You have access to the following class data:
${classContext}

Be concise and actionable. Use bullet points when suggesting multiple items. Reference specific skills or students when relevant.`

    const history = (conversationHistory || [])
      .slice(-10)
      .map((msg: { role: string; content: string }) => ({
        role: msg.role === 'user' ? 'user' as const : 'assistant' as const,
        content: msg.content,
      }))

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: message },
      ],
      max_tokens: 2000,
      temperature: 0.7,
    })

    const response = completion.choices[0]?.message?.content || "I'm having trouble thinking of a response. Please try again."

    return NextResponse.json({ response })
  } catch (error) {
    console.error('Teacher assistant error:', error)
    return NextResponse.json(
      { error: 'Failed to get response' },
      { status: 500 }
    )
  }
}
