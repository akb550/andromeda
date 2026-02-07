/**
 * Infinite Practice Generation System
 * On-demand AI question generation with caching and variety control
 */

import { prisma } from '../db'
import { generatePracticeQuestions, type GeneratedQuestion, type QuestionGenerationContext } from './practice-generator'
import { getPersonalizationProfile } from './learning-style-detector'
import { generateCacheKey } from './service'

export interface InfinitePracticeSession {
  sessionId: string
  userId: string
  classId: string
  skillIds: string[]
  generatedQuestions: GeneratedQuestion[]
  seenQuestionHashes: Set<string>
  currentDifficulty: number
  performanceHistory: Array<{ isCorrect: boolean; difficulty: number; timestamp: Date }>
}

// In-memory session cache for performance (backed by database)
const activeSessions = new Map<string, InfinitePracticeSession>()

// Request deduplication: prevent multiple simultaneous requests for the same session
const pendingRequests = new Map<string, Promise<{ sessionId: string; questions: GeneratedQuestion[] }>>()

/**
 * Start or continue an infinite practice session
 */
export async function startInfinitePracticeSession(
  userId: string,
  classId: string,
  skillIds?: string[],
  sessionId?: string
): Promise<{ sessionId: string; questions: GeneratedQuestion[] }> {
  // Create a request key for deduplication
  const requestKey = sessionId || `${userId}-${classId}-${skillIds?.join(',') || 'auto'}`
  
  // Check if there's already a pending request for this session
  const pendingRequest = pendingRequests.get(requestKey)
  if (pendingRequest) {
    return pendingRequest
  }

  // Create the request promise with timeout
  const requestPromise = (async () => {
    try {
      // Add timeout to prevent hanging (30 seconds max)
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Practice session start timed out')), 30000)
      })
      
      return await Promise.race([
        startInfinitePracticeSessionInternal(userId, classId, skillIds, sessionId),
        timeoutPromise,
      ])
    } finally {
      // Remove from pending requests after completion
      pendingRequests.delete(requestKey)
    }
  })()

  // Store the pending request
  pendingRequests.set(requestKey, requestPromise)

  return requestPromise
}

async function startInfinitePracticeSessionInternal(
  userId: string,
  classId: string,
  skillIds?: string[],
  sessionId?: string
): Promise<{ sessionId: string; questions: GeneratedQuestion[] }> {
  // Try to get existing active session from database first
  if (sessionId) {
    // Check in-memory cache first
    if (activeSessions.has(sessionId)) {
      const session = activeSessions.get(sessionId)!
      return {
        sessionId: session.sessionId,
        questions: session.generatedQuestions,
      }
    }

    // Check database for existing session
    try {
      if (!(prisma as any).infinitePracticeSession) {
        throw new Error('Database model not available')
      }
      
      const dbSession = await (prisma as any).infinitePracticeSession.findUnique({
        where: { id: sessionId },
      })

      if (dbSession && dbSession.status === 'ACTIVE' && dbSession.expiresAt > new Date()) {
        // Restore session from database
        const questions = JSON.parse(dbSession.questions) as GeneratedQuestion[]
        
        // Note: AnswerKey validation happens client-side in PracticePlayer right before checking answers
        
        const session: InfinitePracticeSession = {
          sessionId: dbSession.id,
          userId: dbSession.userId,
          classId: dbSession.classId,
          skillIds: JSON.parse(dbSession.skillIds),
          generatedQuestions: questions,
          seenQuestionHashes: new Set(), // Will be rebuilt as needed
          currentDifficulty: dbSession.currentDifficulty,
          performanceHistory: dbSession.performanceHistory
            ? JSON.parse(dbSession.performanceHistory)
            : [],
        }

        activeSessions.set(sessionId, session)
        return {
          sessionId: session.sessionId,
          questions,
        }
      }
    } catch (error) {
      console.error('Error loading session from database:', error)
    }
  }

  // Check for any existing active session for this user/class
  try {
    if (!(prisma as any).infinitePracticeSession) {
      throw new Error('Database model not available')
    }
    
    const existingSession = await (prisma as any).infinitePracticeSession.findFirst({
      where: {
        userId,
        classId,
        status: 'ACTIVE',
        expiresAt: {
          gt: new Date(),
        },
      },
      orderBy: { updatedAt: 'desc' },
    })

    if (existingSession) {
      // Resume existing session
      const questions = JSON.parse(existingSession.questions) as GeneratedQuestion[]
      
      // Note: AnswerKey validation happens client-side in PracticePlayer right before checking answers
      
      const session: InfinitePracticeSession = {
        sessionId: existingSession.id,
        userId: existingSession.userId,
        classId: existingSession.classId,
        skillIds: JSON.parse(existingSession.skillIds),
        generatedQuestions: questions,
        seenQuestionHashes: new Set(),
        currentDifficulty: existingSession.currentDifficulty,
        performanceHistory: existingSession.performanceHistory
          ? JSON.parse(existingSession.performanceHistory)
          : [],
      }

      activeSessions.set(existingSession.id, session)
      return {
        sessionId: existingSession.id,
        questions,
      }
    }
  } catch (error) {
    console.error('Error checking for existing session:', error)
  }

  // Create new session
  let session: InfinitePracticeSession
  {
    // Determine skills to practice
    let targetSkillIds = skillIds || []

    if (targetSkillIds.length === 0) {
      // Optimized: Run all fallback queries in parallel for faster response
      const [weakSkillsResult, recentAssignment, classSubject] = await Promise.all([
        // Try to get weak skills (but don't wait too long - use a faster query)
        (async () => {
          try {
            // Use a faster query: get recent attempts and calculate weak skills on the fly
            const recentAttempts = await prisma.attempt.findMany({
              where: {
                userId,
                assignment: { classId },
              },
              include: {
                question: {
                  select: { skillId: true },
                },
              },
              take: 50, // Only check recent 50 attempts for speed
              orderBy: { submittedAt: 'desc' },
            })

            // Group by skill and calculate accuracy
            const skillStats = new Map<string, { correct: number; total: number }>()
            for (const attempt of recentAttempts) {
              const skillId = attempt.question.skillId
              if (!skillId) continue
              
              if (!skillStats.has(skillId)) {
                skillStats.set(skillId, { correct: 0, total: 0 })
              }
              const stats = skillStats.get(skillId)!
              stats.total++
              if (attempt.isCorrect) stats.correct++
            }

            // Get skills with accuracy < 70%
            const weakSkillIds: string[] = []
            for (const [skillId, stats] of Array.from(skillStats.entries())) {
              if (stats.total >= 3) {
                const accuracy = stats.correct / stats.total
                if (accuracy < 0.7) {
                  weakSkillIds.push(skillId)
                }
              }
            }
            return weakSkillIds.slice(0, 5)
          } catch (error) {
            console.error('Error getting weak skills:', error)
            return []
          }
        })(),
        // Get recent assignment in parallel
        prisma.assignment.findFirst({
          where: {
            classId,
            status: 'PUBLISHED',
          },
          include: {
            assignmentSkills: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        // Get class subject in parallel
        prisma.class.findUnique({
          where: { id: classId },
          select: { subject: true },
        }),
      ])

      // Use weak skills if available
      if (weakSkillsResult.length > 0) {
        targetSkillIds = weakSkillsResult
      }
      // If no weak skills, use recent assignment skills
      else if (recentAssignment && recentAssignment.assignmentSkills.length > 0) {
        targetSkillIds = recentAssignment.assignmentSkills.map((as) => as.skillId).slice(0, 5)
      }
      // Final fallback: get skills from class subject (already loaded)
      else if (classSubject) {
        const skills = await prisma.skill.findMany({
          where: { subject: classSubject.subject },
          take: 5,
        })
        targetSkillIds = skills.map((s) => s.id)
      }
    }

    // Generate initial batch of questions first
    const tempSession: InfinitePracticeSession = {
      sessionId: '', // Will be set after DB creation
      userId,
      classId,
      skillIds: targetSkillIds,
      generatedQuestions: [],
      seenQuestionHashes: new Set(),
      currentDifficulty: 3,
      performanceHistory: [],
    }

    let initialQuestions = await generateNextBatch(tempSession, 5)
    
    // If no questions were generated, try to generate at least one fallback question
    if (initialQuestions.length === 0) {
      console.warn('[Infinite Practice] No questions generated, attempting fallback generation...')
      // Try to generate a single question using the first available skill
      if (targetSkillIds.length > 0) {
        const firstSkill = await prisma.skill.findUnique({
          where: { id: targetSkillIds[0] },
        })
        if (firstSkill) {
          const { generatePracticeQuestions } = await import('./practice-generator')
          const fallbackQuestions = await generatePracticeQuestions({
            skillId: firstSkill.id,
            skillName: firstSkill.name,
            skillDescription: firstSkill.description || undefined,
            subject: firstSkill.subject,
            difficulty: 3,
            targetCount: 1,
          })
          if (fallbackQuestions.length > 0) {
            initialQuestions = fallbackQuestions.slice(0, 1)
            console.log('[Infinite Practice] Generated fallback question')
          }
        }
      }
    }

    // Note: AnswerKey validation happens client-side in PracticePlayer right before checking answers
    // This ensures answerKeys are validated and fixed immediately when needed, without blocking session creation

    // Create session in database (with fallback to in-memory if DB not available)
    const expiresAt = new Date()
    expiresAt.setHours(expiresAt.getHours() + 24) // 24 hour expiry

    let dbSessionId: string
    try {
      // Check if the model exists
      if ((prisma as any).infinitePracticeSession) {
        const dbSession = await (prisma as any).infinitePracticeSession.create({
          data: {
            userId,
            classId,
            skillIds: JSON.stringify(targetSkillIds),
            questions: JSON.stringify(initialQuestions),
            currentIndex: 0,
            completedCount: 0,
            currentDifficulty: 3,
            status: 'ACTIVE',
            expiresAt,
          },
        })
        dbSessionId = dbSession.id
      } else {
        throw new Error('Database model not available')
      }
    } catch (error) {
      // Fallback to in-memory session if database is not set up
      console.warn('Database session storage not available, using in-memory storage:', error)
      dbSessionId = `inf-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    }

    session = {
      sessionId: dbSessionId,
      userId,
      classId,
      skillIds: targetSkillIds,
      generatedQuestions: initialQuestions,
      seenQuestionHashes: new Set(),
      currentDifficulty: 3,
      performanceHistory: [],
    }

    activeSessions.set(dbSessionId, session)
  }

  // Questions are already generated for new sessions, or loaded from DB for existing ones
  const questions = session.generatedQuestions

  // Update session in database (if available)
  try {
    if ((prisma as any).infinitePracticeSession) {
      await (prisma as any).infinitePracticeSession.update({
        where: { id: session.sessionId },
        data: {
          questions: JSON.stringify(questions),
          updatedAt: new Date(),
        },
      })
    }
  } catch (error) {
    // Silently fail - session is still in memory
    console.warn('Could not update session in database (using in-memory only):', error)
  }

  return {
    sessionId: session.sessionId,
    questions,
  }
}

/**
 * Generate next batch of questions for a session
 */
export async function generateNextBatch(
  session: InfinitePracticeSession,
  count: number = 5
): Promise<GeneratedQuestion[]> {
  // Get learning style
  const learningStyle = await getPersonalizationProfile(session.userId, session.classId).catch(() => undefined)

  // Get skills
  const skills = await prisma.skill.findMany({
    where: { id: { in: session.skillIds } },
  })

  if (skills.length === 0) {
    return []
  }

  // Calculate adaptive difficulty based on performance
  const recentPerformance = session.performanceHistory.slice(-10)
  if (recentPerformance.length >= 3) {
    const recentAccuracy = recentPerformance.filter((p) => p.isCorrect).length / recentPerformance.length
    if (recentAccuracy > 0.8) {
      session.currentDifficulty = Math.min(5, session.currentDifficulty + 0.5)
    } else if (recentAccuracy < 0.5) {
      session.currentDifficulty = Math.max(1, session.currentDifficulty - 0.5)
    }
  }

  // Get recent questions to avoid repetition
  const recentQuestions = session.generatedQuestions
    .slice(-20)
    .map((q) => q.prompt)

  // Generate questions for each skill
  const newQuestions: GeneratedQuestion[] = []

  for (const skill of skills) {
    if (newQuestions.length >= count) break

    const context: QuestionGenerationContext = {
      skillId: skill.id,
      skillName: skill.name,
      skillDescription: skill.description || undefined,
      subject: skill.subject,
      difficulty: Math.round(session.currentDifficulty),
      learningStyle,
      recentQuestions,
      targetCount: Math.ceil(count / skills.length),
    }

    const questions = await generatePracticeQuestions(context)

    // Note: AnswerKey validation happens client-side in PracticePlayer right before checking answers

    // Filter out duplicates
    for (const question of questions) {
      const questionHash = hashQuestion(question.prompt)
      if (!session.seenQuestionHashes.has(questionHash)) {
        session.seenQuestionHashes.add(questionHash)
        session.generatedQuestions.push(question)
        newQuestions.push(question)
      }
    }
  }

  return newQuestions.slice(0, count)
}

/**
 * Record performance and adapt
 */
export async function recordPracticePerformance(
  sessionId: string,
  isCorrect: boolean,
  difficulty: number
): Promise<void> {
  const session = activeSessions.get(sessionId)
  if (!session) {
    // Try to load from database
    try {
      if (!(prisma as any).infinitePracticeSession) {
        return // Database not available, can't record performance
      }
      
      const dbSession = await (prisma as any).infinitePracticeSession.findUnique({
        where: { id: sessionId },
      })
      if (!dbSession || dbSession.status !== 'ACTIVE') return
      
      // Restore session
      const questions = JSON.parse(dbSession.questions) as GeneratedQuestion[]
      const restoredSession: InfinitePracticeSession = {
        sessionId: dbSession.id,
        userId: dbSession.userId,
        classId: dbSession.classId,
        skillIds: JSON.parse(dbSession.skillIds),
        generatedQuestions: questions,
        seenQuestionHashes: new Set(),
        currentDifficulty: dbSession.currentDifficulty,
        performanceHistory: dbSession.performanceHistory
          ? JSON.parse(dbSession.performanceHistory)
          : [],
      }
      activeSessions.set(sessionId, restoredSession)
      restoredSession.performanceHistory.push({
        isCorrect,
        difficulty,
        timestamp: new Date(),
      })
      
      // Update in database
      await (prisma as any).infinitePracticeSession.update({
        where: { id: sessionId },
        data: {
          performanceHistory: JSON.stringify(restoredSession.performanceHistory.slice(-50)),
          updatedAt: new Date(),
        },
      })
      return
    } catch (error) {
      console.error('Error loading session for performance recording:', error)
      return
    }
  }

  session.performanceHistory.push({
    isCorrect,
    difficulty,
    timestamp: new Date(),
  })

  // Keep only last 50 performance records
  if (session.performanceHistory.length > 50) {
    session.performanceHistory = session.performanceHistory.slice(-50)
  }

  // Update in database (if available)
  try {
    if ((prisma as any).infinitePracticeSession) {
      await (prisma as any).infinitePracticeSession.update({
        where: { id: sessionId },
        data: {
          performanceHistory: JSON.stringify(session.performanceHistory),
          updatedAt: new Date(),
        },
      })
    }
  } catch (error) {
    // Silently fail - performance history is still in memory
    console.warn('Could not update performance history in database:', error)
  }
}

/**
 * Get session statistics
 */
export function getSessionStats(sessionId: string): {
  totalQuestions: number
  correctAnswers: number
  accuracy: number
  currentDifficulty: number
} | null {
  const session = activeSessions.get(sessionId)
  if (!session) return null

  const total = session.performanceHistory.length
  const correct = session.performanceHistory.filter((p) => p.isCorrect).length
  const accuracy = total > 0 ? correct / total : 0

  return {
    totalQuestions: total,
    correctAnswers: correct,
    accuracy,
    currentDifficulty: session.currentDifficulty,
  }
}

/**
 * End a practice session
 */
export function endSession(sessionId: string): void {
  activeSessions.delete(sessionId)
}

/**
 * Hash question for duplicate detection
 */
function hashQuestion(prompt: string): string {
  // Simple hash - in production, use a proper hash function
  return Buffer.from(prompt.toLowerCase().replace(/\s+/g, ' ').trim()).toString('base64').substring(0, 32)
}

/**
 * Get cached questions from pool (for performance)
 */
export async function getCachedQuestionsFromPool(
  skillIds: string[],
  difficulty: number,
  count: number
): Promise<GeneratedQuestion[]> {
  // Check database cache for pre-generated questions
  try {
    const cached = await (prisma as any).aIGeneratedQuestion.findMany({
      where: {
        cacheKey: {
          startsWith: `practice-question:`,
        },
        expiresAt: {
          gt: new Date(),
        },
      },
      take: count * 2, // Get more than needed for variety
    })

    if (cached && cached.length >= count) {
      const questions = cached
        .map((c: any) => {
          try {
            return JSON.parse(c.content) as GeneratedQuestion
          } catch {
            return null
          }
        })
        .filter((q: GeneratedQuestion | null): q is GeneratedQuestion => 
          q !== null && skillIds.includes(q.skillId) && Math.abs(q.difficulty - difficulty) <= 1
        )
        .slice(0, count)

      if (questions.length >= count) {
        return questions
      }
    }
  } catch (error) {
    console.error('Error getting cached questions:', error)
  }

  return []
}

