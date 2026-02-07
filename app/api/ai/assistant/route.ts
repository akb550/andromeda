import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { chatWithAI, AIMessage, AIContext } from '@/lib/ai'
import { prisma } from '@/lib/db'

export const maxDuration = 60; // Increase timeout to 60 seconds

export async function POST(req: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return new NextResponse('Unauthorized', { status: 401 })
    }

    const body = await req.json()
    const { message, context, conversationHistory } = body

    if (!message) {
      return new NextResponse('Message is required', { status: 400 })
    }

    // Build AI Context
    const aiContext: AIContext = {
      classId: context?.classId,
      userId: session.id,
      hasActiveHomework: false, // TODO: Check DB for active homework status
      conceptOnlyMode: false,   // TODO: Add toggle for this in UI
      skillName: context?.skillName,
      skillDescription: context?.skillDescription,
      subject: context?.subject,
      classGuidance: undefined // TODO: Fetch from class settings
    }
    
    // Construct message history for AI
    // We limit history to keep context window manageable
    const history: AIMessage[] = (conversationHistory || []).map((msg: any) => ({
      role: msg.role === 'user' ? 'user' : 'assistant',
      content: msg.content
    }))

    // Add current message
    history.push({ role: 'user', content: message })

    // Get response from AI
    const response = await chatWithAI(history, aiContext)

    return NextResponse.json({ response })
  } catch (error) {
    console.error('Error in AI Assistant API:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}
