import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

// Access the model directly - it exists at runtime even if TypeScript doesn't know about it
function getTeachingAssistantConversation() {
  return (prisma as any).teachingAssistantConversation
}

function getConversationModelOrThrow() {
  const model = getTeachingAssistantConversation()
  if (!model) {
    throw new Error('TeachingAssistantConversation model unavailable')
  }
  return model
}

// GET all conversations for the current user
export async function GET(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const conversations = await getConversationModelOrThrow().findMany({
      where: {
        userId: session.id,
      },
      include: {
        class: {
          select: {
            id: true,
            name: true,
            subject: true,
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    })

    return NextResponse.json({ conversations })
  } catch (error: any) {
    console.error('Error fetching conversations:', error)
    console.error('Error code:', error.code)
    console.error('Error meta:', error.meta)
    console.error('Full error:', JSON.stringify(error, null, 2))
    return NextResponse.json(
      { error: error.message || 'Internal server error', code: error.code, meta: error.meta },
      { status: 500 }
    )
  }
}

// POST - Create or update a conversation
export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { conversationId, classId, skillId, skillName, messages } = await request.json()

    if (!classId || !messages) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Verify user has access to this class
    const membership = await prisma.classMembership.findUnique({
      where: {
        classId_userId: {
          classId,
          userId: session.id,
        },
      },
    })

    if (!membership) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      )
    }

    // Validate and prepare data
    if (!Array.isArray(messages)) {
      return NextResponse.json(
        { error: 'Messages must be an array' },
        { status: 400 }
      )
    }

    const conversationData = {
      userId: session.id,
      classId,
      skillId: skillId || null,
      skillName: skillName || null,
      messages: JSON.stringify(messages),
    }

    console.log('Saving conversation with data:', {
      ...conversationData,
      messages: '[stringified]',
      messageCount: messages.length
    })

    let conversation
    try {
      if (conversationId) {
        // Update existing conversation
        console.log('Updating conversation:', conversationId)
        conversation = await getConversationModelOrThrow().update({
          where: {
            id: conversationId,
          },
          data: conversationData,
          include: {
            class: {
              select: {
                id: true,
                name: true,
                subject: true,
              },
            },
          },
        })
      } else {
        // Create new conversation
        console.log('Creating new conversation')
        conversation = await getConversationModelOrThrow().create({
          data: conversationData,
          include: {
            class: {
              select: {
                id: true,
                name: true,
                subject: true,
              },
            },
          },
        })
      }
      console.log('Conversation saved successfully:', conversation.id)
    } catch (prismaError: any) {
      console.error('Prisma error details:', {
        code: prismaError.code,
        meta: prismaError.meta,
        message: prismaError.message,
      })
      throw prismaError
    }

    return NextResponse.json({ conversation })
  } catch (error: any) {
    console.error('Error saving conversation:', error)
    console.error('Error code:', error.code)
    console.error('Error meta:', error.meta)
    console.error('Full error:', JSON.stringify(error, null, 2))
    return NextResponse.json(
      { 
        error: error.message || 'Internal server error', 
        code: error.code,
        meta: error.meta,
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined
      },
      { status: 500 }
    )
  }
}

// DELETE a conversation
export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const conversationId = searchParams.get('id')

    if (!conversationId) {
      return NextResponse.json(
        { error: 'Missing conversation ID' },
        { status: 400 }
      )
    }

    // Verify user owns this conversation
    const conversation = await getConversationModelOrThrow().findUnique({
      where: {
        id: conversationId,
      },
    })

    if (!conversation || conversation.userId !== session.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      )
    }

    await getConversationModelOrThrow().delete({
      where: {
        id: conversationId,
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting conversation:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

