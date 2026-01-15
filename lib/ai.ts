/**
 * AI API Integration for Andromeda
 * Handles Teaching Assistant chat functionality with guardrails
 */

export interface AIContext {
  classId: string
  userId: string
  hasActiveHomework: boolean
  conceptOnlyMode: boolean
  classGuidance?: string
}

export interface AIMessage {
  role: 'user' | 'assistant'
  content: string
}

/**
 * Call AI API for Teaching Assistant chat
 * This will use OpenAI or another AI provider
 */
export async function chatWithAI(
  messages: AIMessage[],
  context: AIContext
): Promise<string> {
  // Guardrails: Block direct answers during active homework
  if (context.hasActiveHomework && !context.conceptOnlyMode) {
    return "I'm here to help with concepts, but I can't provide direct answers to active assignments. What concept are you struggling with?"
  }

  // For now, return a placeholder response
  // TODO: Integrate with OpenAI API or another provider
  const systemPrompt = buildSystemPrompt(context)
  
  // In production, this would call the actual AI API
  // For now, return a helpful placeholder
  return `I understand you're asking about: "${messages[messages.length - 1].content}". 

I'm here to help explain concepts and provide similar examples. However, I can't give direct answers to assignment questions.

Would you like me to explain the underlying concept, or work through a similar example problem?`
}

function buildSystemPrompt(context: AIContext): string {
  let prompt = `You are an AI Teaching Assistant for a class. Your role is to help students understand concepts, not to give direct answers to assignment questions.

Rules:
- Explain concepts clearly
- Provide similar example problems
- Guide students to discover answers themselves
- Never provide direct answers to active assignments
`

  if (context.hasActiveHomework) {
    prompt += `\nIMPORTANT: The student has active homework. Only provide concept explanations, not direct answers.\n`
  }

  if (context.classGuidance) {
    prompt += `\nClass-specific guidance:\n${context.classGuidance}\n`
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
  ]

  return directAnswerPatterns.some((pattern) => pattern.test(message))
}

/**
 * Extract concept from message (for concept-only mode)
 */
export function extractConcept(message: string): string | null {
  // Simple extraction - in production, use NLP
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

