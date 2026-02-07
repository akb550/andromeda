import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { generateTutorial, generatePersonalizedTutorialPath, generateTutorialStream } from '@/lib/ai/tutorial-generator'
import { prisma } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return new NextResponse('Unauthorized', { status: 401 })
    }

    const { skillId, classId, personalized = false, stream = false } = await req.json()

    if (!skillId) {
      return new NextResponse('Skill ID required', { status: 400 })
    }

    // Personalized tutorial path
    if (personalized && classId) {
      const path = await generatePersonalizedTutorialPath(session.id, classId, skillId)
      return NextResponse.json({ path })
    }

    // Streaming tutorial
    if (stream) {
      const stream = await generateTutorialStream(skillId, session.id, classId)
      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
        },
      })
    }

    // Standard tutorial generation
    const tutorial = await generateTutorial(skillId, session.id, classId)
    return NextResponse.json({ tutorial })
  } catch (error) {
    console.error('Error generating tutorial:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}

