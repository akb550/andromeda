import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { validateAnswerKey } from '@/lib/ai/answerkey-validator'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { prompt, answerKey, type, options } = body

    if (!prompt || !answerKey) {
      return NextResponse.json(
        { error: 'prompt and answerKey required' },
        { status: 400 }
      )
    }

    const choices = options?.map((o: { text: string }) => o.text) ?? null

    const result = await validateAnswerKey({
      prompt,
      answerKey,
      type: type ?? 'SHORT_ANSWER',
      choices,
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error('Verify answer key error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Verification failed' },
      { status: 500 }
    )
  }
}
