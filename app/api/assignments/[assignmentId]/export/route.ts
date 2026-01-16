import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { getAssignmentAnalytics, getAssignmentStudentStats } from '@/lib/assignment-utils'

/**
 * GET /api/assignments/[assignmentId]/export
 * Export assignment analytics as CSV
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { assignmentId: string } }
) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: params.assignmentId },
      include: {
        class: {
          include: {
            memberships: {
              where: { roleInClass: 'TEACHER' },
            },
          },
        },
      },
    })

    if (!assignment || assignment.class.memberships[0]?.userId !== session.id) {
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })
    }

    const analytics = await getAssignmentAnalytics(params.assignmentId)
    const studentStats = await getAssignmentStudentStats(params.assignmentId)

    // Generate CSV
    let csv = `Assignment: ${assignment.title}\n`
    csv += `Class: ${assignment.class.name}\n`
    csv += `Due Date: ${assignment.dueAt ? new Date(assignment.dueAt).toLocaleDateString() : 'N/A'}\n`
    csv += `Total Students: ${analytics.totalStudents}\n`
    csv += `Completion Rate: ${Math.round(analytics.completionRate * 100)}%\n`
    csv += `Average Accuracy: ${Math.round(analytics.averageAccuracy * 100)}%\n\n`

    csv += `Student Performance\n`
    csv += `Student Name,Completion Rate,Average Accuracy,Attempts,Last Activity\n`
    for (const student of studentStats) {
      csv += `"${student.studentName}",${Math.round(student.completionRate * 100)}%,${Math.round(student.averageAccuracy * 100)}%,${student.attemptsCount},${student.lastActivity ? new Date(student.lastActivity).toLocaleDateString() : 'N/A'}\n`
    }

    csv += `\nQuestion Performance\n`
    csv += `Question Number,Prompt,Accuracy,Attempts\n`
    for (let i = 0; i < analytics.questionStats.length; i++) {
      const question = analytics.questionStats[i]
      csv += `${i + 1},"${question.prompt.replace(/"/g, '""')}",${Math.round(question.accuracy * 100)}%,${question.attemptsCount}\n`
    }

    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="assignment-${assignment.title.replace(/[^a-z0-9]/gi, '-')}-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    })
  } catch (error) {
    console.error('Export assignment error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

