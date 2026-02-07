/**
 * Core AI Service Infrastructure
 * Centralized OpenAI client management with caching, batching, error handling, and rate limiting
 */

import OpenAI from 'openai'
import { prisma } from '../db'

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export type AIModel = 'gpt-4o' | 'gpt-4o-mini' | 'o1-preview' | 'o1-mini'

export interface AICallOptions {
  model?: AIModel
  temperature?: number
  maxTokens?: number
  responseFormat?: { type: 'json_object' } | { type: 'text' }
  stream?: boolean
  cacheKey?: string
  cacheTTL?: number // in seconds
  retries?: number
}

export interface CacheEntry<T> {
  data: T
  expiresAt: Date
}

// In-memory cache for fast access
const memoryCache = new Map<string, CacheEntry<any>>()

// Rate limiting: track requests per minute
const rateLimitMap = new Map<string, { count: number; resetAt: Date }>()
const RATE_LIMIT_PER_MINUTE = 60 // Adjust based on your OpenAI tier

/**
 * Get or create cache entry
 */
async function getCached<T>(key: string): Promise<T | null> {
  // Check memory cache first
  const memEntry = memoryCache.get(key)
  if (memEntry && memEntry.expiresAt > new Date()) {
    return memEntry.data
  }

  // Check database cache
  try {
    // Note: Prisma client needs to be regenerated after schema changes
    // Run: npx prisma generate
    const dbEntry = await (prisma as any).aIGeneratedQuestion?.findUnique({
      where: {
        cacheKey: key,
      },
    })

    if (dbEntry && dbEntry.expiresAt > new Date()) {
      const data = JSON.parse(dbEntry.content)
      // Update memory cache
      memoryCache.set(key, {
        data,
        expiresAt: dbEntry.expiresAt,
      })
      return data
    }
  } catch (error) {
    console.error('Cache read error:', error)
  }

  return null
}

/**
 * Set cache entry
 */
async function setCached<T>(key: string, data: T, ttl: number): Promise<void> {
  const expiresAt = new Date(Date.now() + ttl * 1000)

  // Update memory cache
  memoryCache.set(key, { data, expiresAt })

  // Update database cache (for persistence across restarts)
  try {
    // Note: Prisma client needs to be regenerated after schema changes
    // Run: npx prisma generate
    await (prisma as any).aIGeneratedQuestion?.upsert({
      where: { cacheKey: key },
      create: {
        cacheKey: key,
        content: JSON.stringify(data),
        expiresAt,
      },
      update: {
        content: JSON.stringify(data),
        expiresAt,
      },
    })
  } catch (error) {
    console.error('Cache write error:', error)
  }
}

/**
 * Check rate limit
 */
function checkRateLimit(identifier: string): boolean {
  const now = new Date()
  const entry = rateLimitMap.get(identifier)

  if (!entry || entry.resetAt < now) {
    rateLimitMap.set(identifier, {
      count: 1,
      resetAt: new Date(now.getTime() + 60000), // Reset in 1 minute
    })
    return true
  }

  if (entry.count >= RATE_LIMIT_PER_MINUTE) {
    return false
  }

  entry.count++
  return true
}

/**
 * Retry with exponential backoff
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  retries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn()
    } catch (error: any) {
      if (i === retries - 1) throw error

      // Don't retry on certain errors
      if (error.code === 'insufficient_quota' || error.code === 'invalid_api_key') {
        throw error
      }

      const delay = baseDelay * Math.pow(2, i)
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }
  throw new Error('Max retries exceeded')
}

/**
 * Main AI service call function
 */
export async function callAI<T = any>(
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  options: AICallOptions = {}
): Promise<T> {
  const {
    model = 'gpt-4o',
    temperature = 0.7,
    maxTokens = 2000,
    responseFormat,
    cacheKey,
    cacheTTL = 3600, // Default 1 hour
    retries = 3,
  } = options

  // Check cache first
  if (cacheKey) {
    const cached = await getCached<T>(cacheKey)
    if (cached !== null) {
      return cached
    }
  }

  // Check rate limit
  const rateLimitId = `ai:${model}`
  if (!checkRateLimit(rateLimitId)) {
    throw new Error('Rate limit exceeded. Please try again in a moment.')
  }

  // Make API call with retries
  const completion = await retryWithBackoff(async () => {
    return await openai.chat.completions.create({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
      ...(responseFormat && { response_format: responseFormat }),
    })
  }, retries)

  const content = completion.choices[0]?.message?.content
  if (!content) {
    throw new Error('No content returned from AI')
  }

  // Parse response
  let result: T
  if (responseFormat?.type === 'json_object') {
    try {
      result = JSON.parse(content) as T
    } catch (error) {
      throw new Error('Failed to parse JSON response from AI')
    }
  } else {
    result = content as T
  }

  // Cache result
  if (cacheKey) {
    await setCached(cacheKey, result, cacheTTL)
  }

  return result
}

/**
 * Stream AI responses (for long-form content)
 */
export async function streamAI(
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  options: Omit<AICallOptions, 'stream' | 'cacheKey'> = {}
): Promise<ReadableStream<string>> {
  const {
    model = 'gpt-4o',
    temperature = 0.7,
    maxTokens = 4000,
  } = options

  // Check rate limit
  const rateLimitId = `ai:${model}:stream`
  if (!checkRateLimit(rateLimitId)) {
    throw new Error('Rate limit exceeded. Please try again in a moment.')
  }

  const stream = await openai.chat.completions.create({
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: true,
  })

  // Convert to ReadableStream
  return new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          const content = chunk.choices[0]?.delta?.content
          if (content) {
            controller.enqueue(content)
          }
        }
        controller.close()
      } catch (error) {
        controller.error(error)
      }
    },
  })
}

/**
 * Batch AI calls for efficiency
 */
export async function batchAICalls<T>(
  calls: Array<{
    messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[]
    options?: AICallOptions
  }>
): Promise<T[]> {
  // Process in parallel (with some concurrency limit)
  const CONCURRENCY_LIMIT = 5
  const results: T[] = []

  for (let i = 0; i < calls.length; i += CONCURRENCY_LIMIT) {
    const batch = calls.slice(i, i + CONCURRENCY_LIMIT)
    const batchResults = await Promise.all(
      batch.map((call) => callAI<T>(call.messages, call.options))
    )
    results.push(...batchResults)
  }

  return results
}

/**
 * Generate cache key from parameters
 */
export function generateCacheKey(
  prefix: string,
  params: Record<string, any>
): string {
  const sortedParams = Object.keys(params)
    .sort()
    .map((key) => `${key}:${JSON.stringify(params[key])}`)
    .join('|')
  return `${prefix}:${Buffer.from(sortedParams).toString('base64')}`
}

/**
 * Clear expired cache entries (run periodically)
 */
export async function clearExpiredCache(): Promise<void> {
  // Clear memory cache
  const now = new Date()
  const keysToDelete: string[] = []
  memoryCache.forEach((entry, key) => {
    if (entry.expiresAt <= now) {
      keysToDelete.push(key)
    }
  })
  keysToDelete.forEach((key) => memoryCache.delete(key))

  // Clear database cache
  try {
    // Note: Prisma client needs to be regenerated after schema changes
    // Run: npx prisma generate
    await (prisma as any).aIGeneratedQuestion?.deleteMany({
      where: {
        expiresAt: { lte: now },
      },
    })
  } catch (error) {
    console.error('Error clearing expired cache:', error)
  }
}

/**
 * Get cost estimate for a call (rough approximation)
 */
export function estimateCost(
  model: AIModel,
  inputTokens: number,
  outputTokens: number
): number {
  // Rough cost estimates per 1K tokens (as of 2024)
  const costs: Record<AIModel, { input: number; output: number }> = {
    'gpt-4o': { input: 0.0025, output: 0.01 },
    'gpt-4o-mini': { input: 0.00015, output: 0.0006 },
    'o1-preview': { input: 0.015, output: 0.06 },
    'o1-mini': { input: 0.003, output: 0.012 },
  }

  const modelCosts = costs[model] || costs['gpt-4o-mini']
  return (inputTokens / 1000) * modelCosts.input + (outputTokens / 1000) * modelCosts.output
}

