import OpenAI from 'openai'
import { prisma } from './db'

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export interface AIContext {
  classId: string
  userId: string
  hasActiveHomework: boolean
  conceptOnlyMode: boolean
  classGuidance?: string
  skillName?: string
  skillDescription?: string
  subject?: string
}

export interface AIMessage {
  role: 'user' | 'assistant'
  content: string
}

/**
 * Call AI API for Teaching Assistant chat
 * USES: gpt-5-mini for fast, responsive chat
 */
export async function chatWithAI(
  messages: AIMessage[],
  context: AIContext
): Promise<string> {
  // 1. Local Guardrails (Fast check before paying for API)
  if (context.hasActiveHomework && !context.conceptOnlyMode) {
    if (isDirectAnswerRequest(messages[messages.length - 1].content)) {
      return "I'm here to help with concepts, but since you have an active assignment, I can't provide direct answers. What part of the concept is confusing you?"
    }
  }

  try {
    // 2. Build the System Prompt
    const systemPrompt = buildSystemPrompt(context)

    // 3. Call OpenAI
    const completion = await openai.chat.completions.create({
      model: 'gpt-5-mini', // Teaching Assistant model
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map(m => ({
          role: m.role,
          content: m.content
        }))
      ],
      max_completion_tokens: 3000,
      temperature: 1,
    })

    return completion.choices[0]?.message?.content || "I'm having trouble thinking of a response. Please try again."

  } catch (error: any) {
    // Improved error logging
    console.error('OpenAI API Error Details:', {
      message: error.message,
      code: error.code,
      type: error.type,
      param: error.param,
    })
    
    // Return a more specific error if possible, or fall back to generic
    if (error.code === 'insufficient_quota') {
       return "I'm currently out of energy (quota exceeded). Please check back later."
    }
    
    return "I'm having trouble connecting to the server right now. Please try again in a moment."
  }
}

function buildSystemPrompt(context: AIContext): string {
  let prompt = `You are an encouraging and Socratic AI Teaching Assistant for a class. 
Your goal is to help the student learn, NOT to do the work for them.

CONTEXT:
- Topic: ${context.skillName || 'General Help'}
- Subject: ${context.subject || 'General'}
- Mode: ${context.conceptOnlyMode ? 'Concept Explanation Only' : 'General Assistance'}

RULES:
1. Be concise. Students stop reading long paragraphs.
2. Use markdown for math (e.g., $x^2$).
3. If the user asks for the answer, politely refuse and instead ask a guiding question.
4. If the user is stuck, provide a *similar* example with different numbers.`

  if (context.skillDescription) {
    prompt += `\nTopic Description: ${context.skillDescription}`
  }

  if (context.hasActiveHomework) {
    prompt += `\n\nCRITICAL: The student is working on an ACTIVE ASSIGNMENT. You must NOT reveal answers or solve the specific problem they ask about. Only explain the underlying concepts or solve parallel problems.`
  }

  if (context.classGuidance) {
    prompt += `\n\nTeacher Instructions:\n${context.classGuidance}`
  }

  return prompt
}

/**
 * Check if a question is asking for a direct answer (to block)
 */
export function isDirectAnswerRequest(message: string): boolean {
  const directAnswerPatterns = [
    /what is the answer/i,
    /give me the answer/i,
    /tell me the answer/i,
    /what's the solution/i,
    /solve this for me/i,
    /just tell me/i,
    /is the answer/i,
  ]

  return directAnswerPatterns.some((pattern) => pattern.test(message))
}

/**
 * Extract concept from message (for concept-only mode)
 */
export function extractConcept(message: string): string | null {
  const conceptPatterns = [
    /explain (?:the )?concept (?:of )?([^.]+)/i,
    /what is ([^.]+)/i,
    /help (?:me understand|with) ([^.]+)/i,
  ]

  for (const pattern of conceptPatterns) {
    const match = message.match(pattern)
    if (match && match[1]) {
      return match[1].trim()
    }
  }

  return null
}

/**
 * Identify student weaknesses based on performance data
 * USES: gpt-5 for deep reasoning/analysis
 */
export async function identifyWeaknesses(
  userId: string,
  classId?: string
): Promise<{ skillId: string; analysis: string; recommendations: string[] }[]> {
  try {
    // 1. Gather Data
    const attempts = await prisma.attempt.findMany({
      where: {
        userId,
        ...(classId && { assignment: { classId } }),
      },
      include: {
        question: {
          include: {
            skill: true,
          }
        }
      },
      orderBy: { submittedAt: 'desc' },
      take: 50 // Last 50 attempts
    })

    if (attempts.length === 0) return []

    // Group by skill
    const skillPerformance = new Map<string, {
      name: string,
      correct: number,
      total: number,
      recentAttempts: any[]
    }>()

    for (const attempt of attempts) {
      if (!attempt.question.skill) continue
      const skillId = attempt.question.skill.id
      
      if (!skillPerformance.has(skillId)) {
        skillPerformance.set(skillId, {
          name: attempt.question.skill.name,
          correct: 0,
          total: 0,
          recentAttempts: []
        })
      }

      const stats = skillPerformance.get(skillId)!
      stats.total++
      if (attempt.isCorrect) stats.correct++
      stats.recentAttempts.push(attempt)
    }

    // Filter for weak skills (e.g. < 60% accuracy)
    const weakSkills = Array.from(skillPerformance.entries())
      .filter(([_, stats]) => (stats.correct / stats.total) < 0.6)
      .map(([id, stats]) => ({ id, ...stats }))

    if (weakSkills.length === 0) return []

    // 2. Ask AI to analyze
    const prompt = `Analyze the following student performance data and identify specific weaknesses.
    
Skills Data:
${weakSkills.map(s => `- ${s.name}: ${s.correct}/${s.total} correct`).join('\n')}

For each skill, provide:
1. "analysis": A 1-sentence analysis of the potential misunderstanding.
2. "recommendations": An array of 2 specific, actionable short study recommendations.

Return ONLY a JSON object with keys as the skill names (exactly as provided) and values as objects containing "analysis" and "recommendations".`

    const completion = await openai.chat.completions.create({
      model: 'gpt-5', // Reasoning model
      messages: [
        { role: 'system', content: 'You are an educational data analyst. You output JSON.' },
        { role: 'user', content: prompt }
      ],
      response_format: { type: 'json_object' }
    })

    const responseContent = completion.choices[0].message.content
    if (!responseContent) throw new Error('No content from AI')
    
    const analysisData = JSON.parse(responseContent)

    // Merge AI analysis with ID
    return weakSkills.map(s => {
      const aiData = analysisData[s.name] || {}
      return {
        skillId: s.id,
        analysis: aiData.analysis || `Performance is low (${Math.round((s.correct/s.total)*100)}%).`,
        recommendations: aiData.recommendations || [`Review ${s.name} fundamentals`, `Practice simple ${s.name} problems`]
      }
    })

  } catch (error) {
    console.error('Error identifying weaknesses:', error)
    return [] 
  }
}

/**
 * Generate a personalized review plan
 * USES: gpt-5 for strategic planning
 */
export async function generateReviewPlan(
  userId: string,
  classId: string,
  availableTimeMinutes: number
): Promise<{
  topics: string[]
  questionTypes: string[]
  strategy: string
}> {
  try {
     // 1. Get weak skills
     const weaknesses = await identifyWeaknesses(userId, classId)
     
     if (weaknesses.length === 0) {
       return {
         topics: ['General Review'],
         questionTypes: ['Mixed Practice'],
         strategy: `Spend ${availableTimeMinutes} minutes reviewing your recent notes.`
       }
     }

     const prompt = `Create a ${availableTimeMinutes}-minute review plan for a student with these weaknesses:
${weaknesses.map(w => `- ${w.analysis}`).join('\n')}

Return JSON with:
- "topics": array of top 3 topics to focus on
- "questionTypes": array of question types (e.g. "Multiple Choice", "Word Problems")
- "strategy": a 2-sentence strategy on how to spend the time.`

      const completion = await openai.chat.completions.create({
        model: 'gpt-5', // Reasoning model
        messages: [
          { role: 'system', content: 'You are a study strategist. Output JSON.' },
          { role: 'user', content: prompt }
        ],
        response_format: { type: 'json_object' }
      })

      const responseContent = completion.choices[0].message.content
      if (!responseContent) throw new Error('No content from AI')
      return JSON.parse(responseContent)

  } catch (error) {
    console.error('Error generating review plan:', error)
    return {
      topics: ['Review'],
      questionTypes: ['Practice'],
      strategy: 'Focus on your most recent incorrect answers.'
    }
  }
}

export interface TutorialContent {
  title: string
  description: string
  steps: {
    title: string
    content: string
    type: 'explain' | 'example' | 'practice' | 'check'
  }[]
}

/**
 * Generate a tutorial for a specific skill
 * USES: gpt-5 for high-quality content generation
 */
export async function generateTutorial(
  skillName: string,
  skillDescription?: string
): Promise<TutorialContent> {
  const prompt = `Generate a short interactive tutorial for the concept: "${skillName}".
${skillDescription ? `Description: ${skillDescription}` : ''}

Return JSON with:
- "title": Engaging title
- "description": 1 sentence overview
- "steps": Array of 4-6 steps. Each step has:
  - "title": Short step title
  - "content": Explanation or content (use markdown for math)
  - "type": One of "explain", "example", "practice", "check"

Ensure the flow is: Explain -> Example -> Practice/Check.`

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-5', // High-quality model
      messages: [
        { role: 'system', content: 'You are an expert curriculum designer. Output JSON.' },
        { role: 'user', content: prompt }
      ],
      response_format: { type: 'json_object' }
    })

    const responseContent = completion.choices[0].message.content
    if (!responseContent) throw new Error('No content from AI')
    return JSON.parse(responseContent) as TutorialContent

  } catch (error) {
    console.error('Error generating tutorial:', error)
    throw error
  }
}
