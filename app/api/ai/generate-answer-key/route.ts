import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { callAI } from '@/lib/ai/service'
import type { AssignmentQuestion, AnswerKey } from '@/lib/create-assignment-mock'

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session || session.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { question } = body as { question: AssignmentQuestion }

    if (!question?.prompt || !question?.type) {
      return NextResponse.json(
        { error: 'Question prompt and type required' },
        { status: 400 }
      )
    }

    const type = question.type
    const prompt = question.prompt
    const options = question.options

    const systemPrompt = `You are an expert math and science educator. Generate the correct answer key for the given question.
Rules:
- For MCQ: return the correct option id from the choices (e.g. {"correctOptionId": "b"})
- For NUMERIC: return {"numeric": {"value": <number>, "tolerance": 0.01}} - use appropriate tolerance (e.g. 0.01 for decimals)
- For SHORT_ANSWER: return {"expectedAnswers": ["answer1", "answer2"]} - include common acceptable variants
- Solve math problems correctly. Double-check calculations.
- For expressions like $x^2$ or $\\frac{1}{2}$, compute the actual numeric/expression answer.
Return ONLY valid JSON, no markdown or explanation.`

    const userPrompt =
      type === 'MCQ' && options?.length
        ? `Question: ${prompt}\nChoices: ${JSON.stringify(options.map((o) => ({ id: o.id, text: o.text })))}\nReturn JSON: {"correctOptionId": "<id>"}`
        : type === 'NUMERIC'
          ? `Question: ${prompt}\nReturn JSON: {"numeric": {"value": <number>, "tolerance": <number>}}`
          : `Question: ${prompt}\nReturn JSON: {"expectedAnswers": ["answer1", "answer2"]}`

    const response = await callAI<AnswerKey>(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      {
        model: 'gpt-4o',
        temperature: 0.2,
        responseFormat: { type: 'json_object' },
      }
    )

    return NextResponse.json({ answerKey: response })
  } catch (error) {
    console.error('Generate answer key error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate answer key' },
      { status: 500 }
    )
  }
}
