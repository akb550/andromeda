import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { getAllAssignmentProgress, hasMissingWork } from '@/lib/assignment-utils'
import { callAI } from '@/lib/ai/service'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { classId, focus } = await request.json()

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
      { skillName: string; totalAttempts: number; correctAttempts: number; studentCount: number }
    >()

    for (const assignment of class_.assignments) {
      for (const question of assignment.questions) {
        const skillId = question.skillId
        const skillName = question.skill?.name || 'Unknown'

        if (!skillDifficulty.has(skillId)) {
          skillDifficulty.set(skillId, {
            skillName,
            totalAttempts: 0,
            correctAttempts: 0,
            studentCount: 0,
          })
        }

        const skill = skillDifficulty.get(skillId)!
        const studentsAttempted = new Set(question.attempts.map((a) => a.userId))
        skill.studentCount = Math.max(skill.studentCount, studentsAttempted.size)
        skill.totalAttempts += question.attempts.length
        skill.correctAttempts += question.attempts.filter((a) => a.isCorrect).length
      }
    }

    const skillDifficultyArray = Array.from(skillDifficulty.entries())
      .map(([skillId, data]) => ({
        skillId,
        skillName: data.skillName,
        mastery: data.totalAttempts > 0 ? data.correctAttempts / data.totalAttempts : 0,
        studentCount: data.studentCount,
      }))
      .filter((s) => s.mastery < 0.7)
      .sort((a, b) => a.mastery - b.mastery)
      .slice(0, 10)

    const studentsAtRisk: Array<{
      name: string
      completionRate: number
      averageAccuracy: number
      missingWork: boolean
    }> = []

    for (const student of students) {
      const progress = await getAllAssignmentProgress(student.id, classId)
      const completed = progress.filter((p) => p.status === 'completed').length
      const total = progress.length
      const completionRate = total > 0 ? completed / total : 0
      const averageAccuracy =
        progress.length > 0
          ? progress.reduce((sum, p) => sum + p.averageAccuracy, 0) / progress.length
          : 0
      const missing = await hasMissingWork(student.id, classId)

      if (completionRate < 0.7 || averageAccuracy < 0.6 || missing) {
        studentsAtRisk.push({
          name: student.name,
          completionRate,
          averageAccuracy,
          missingWork: missing,
        })
      }
    }

    const focusType = focus === 'atRisk' || focus === 'topIssues' ? focus : undefined

    let systemPrompt: string
    let userContent: string

    if (focusType === 'atRisk') {
      systemPrompt = `You are an expert K-12 math educator. Given a list of at-risk students (low completion, low accuracy, or missing work), provide a brief, actionable summary (2-4 sentences) for the teacher. Focus on patterns, suggested next steps (e.g., 1:1 check-ins, small group), and quick wins. Be specific and practical.`
      const atRiskSummary = studentsAtRisk.length > 0
        ? studentsAtRisk.map((s) => `- ${s.name}: ${Math.round(s.completionRate * 100)}% completion, ${Math.round(s.averageAccuracy * 100)}% accuracy${s.missingWork ? ', has missing work' : ''}`).join('\n')
        : 'No students currently at risk.'
      userContent = `Class: ${class_.name}\n\nAt-risk students:\n${atRiskSummary}\n\nProvide your brief summary:`
    } else if (focusType === 'topIssues') {
      systemPrompt = `You are an expert K-12 math educator. Given a list of skills where the class is struggling (low mastery), provide a brief, actionable summary (2-4 sentences) for the teacher. Focus on the biggest conceptual gaps, suggested remediation (e.g., mini-lessons, practice sets), and priority order. Be specific and practical.`
      const issuesSummary = skillDifficultyArray.length > 0
        ? skillDifficultyArray.map((s) => `- ${s.skillName}: ${Math.round(s.mastery * 100)}% mastery, ${s.studentCount} students`).join('\n')
        : 'No major skill gaps identified yet.'
      userContent = `Class: ${class_.name}\n\nSkills needing attention:\n${issuesSummary}\n\nProvide your brief summary:`
    } else {
      systemPrompt = `You are an expert K-12 math educator. Given class performance data, provide 3-5 concise, actionable recommendations for the teacher.

Focus on:
- Specific skills that need intervention
- Suggested remediation activities (e.g., "Consider a 10-minute mini-lesson on distributing before the next quiz")
- Students who may need 1:1 check-ins
- Quick wins that will have high impact

Be specific and practical. Use bullet points. Keep each recommendation to 1-2 sentences.`
      const dataSummary = `
Class: ${class_.name}
Subject: ${class_.subject}
Students at risk: ${studentsAtRisk.length}
Total students: ${students.length}

Skills needing attention:
${skillDifficultyArray.map((s) => `- ${s.skillName}: ${Math.round(s.mastery * 100)}% mastery, ${s.studentCount} students`).join('\n')}

Students at risk (completion < 70% or accuracy < 60% or missing work):
${studentsAtRisk.map((s) => `- ${s.name}: ${Math.round(s.completionRate * 100)}% completion, ${Math.round(s.averageAccuracy * 100)}% accuracy${s.missingWork ? ', has missing work' : ''}`).join('\n')}
`
      userContent = `Here is the class data:\n\n${dataSummary}\n\nProvide your recommendations:`
    }

    const response = await callAI<string>(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent },
      ],
      {
        model: 'gpt-4o-mini',
        temperature: 0.7,
        maxTokens: 1000,
      }
    )

    return NextResponse.json({
      recommendations: typeof response === 'string' ? response : JSON.stringify(response),
    })
  } catch (error) {
    console.error('Teacher insights AI error:', error)
    return NextResponse.json(
      { error: 'Failed to generate recommendations' },
      { status: 500 }
    )
  }
}
