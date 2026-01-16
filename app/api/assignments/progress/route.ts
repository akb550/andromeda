import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import {
  getAssignmentProgress,
  getAllAssignmentProgress,
  getAssignmentStudentStats,
  getAssignmentAnalytics,
} from '@/lib/assignment-utils'

/**
 * GET /api/assignments/progress
 * Get assignment progress for the current user or all students (if teacher)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const assignmentId = searchParams.get('assignmentId')
    const classId = searchParams.get('classId') || undefined
    const userId = searchParams.get('userId') || session.id // For teachers viewing specific students
    const analytics = searchParams.get('analytics') === 'true' // Teacher analytics

    // If teacher requesting analytics for an assignment
    if (analytics && assignmentId && session.role === 'TEACHER') {
      const stats = await getAssignmentAnalytics(assignmentId)
      return NextResponse.json({ analytics: stats })
    }

    // If teacher requesting student stats for an assignment
    if (assignmentId && session.role === 'TEACHER' && userId !== session.id) {
      const stats = await getAssignmentStudentStats(assignmentId)
      return NextResponse.json({ stats })
    }

    // Get progress for specific assignment
    if (assignmentId) {
      const progress = await getAssignmentProgress(assignmentId, userId)
      if (!progress) {
        return NextResponse.json(
          { error: 'Assignment not found' },
          { status: 404 }
        )
      }
      return NextResponse.json({ progress })
    }

    // Get progress for all assignments in a class
    if (classId) {
      const progress = await getAllAssignmentProgress(userId, classId)
      return NextResponse.json({ progress })
    }

    return NextResponse.json(
      { error: 'Missing assignmentId or classId' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Get assignment progress error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


