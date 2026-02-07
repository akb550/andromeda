'use client'

import { useState, useEffect } from 'react'
import { cn } from '@/lib/utils'

interface AIMessageContentClientProps {
  content: string
  className?: string
  plain?: boolean
}

/**
 * Client-only wrapper that dynamically imports AIMessageContent (react-markdown + KaTeX).
 * Avoids SSR issues with remark-math / rehype-katex / katex.
 * Uses plain text until the markdown bundle loads, or always when plain=true.
 */
export function AIMessageContentClient({
  content,
  className,
  plain,
}: AIMessageContentClientProps) {
  const [MarkdownRenderer, setMarkdownRenderer] = useState<
    React.ComponentType<{ content: string; className?: string; plain?: boolean }> | null
  >(null)

  useEffect(() => {
    if (plain) return
    import('@/components/ai-message-content')
      .then((mod) => setMarkdownRenderer(() => mod.AIMessageContent))
      .catch(() => setMarkdownRenderer(null))
  }, [plain])

  const plainEl = (
    <span className={cn('whitespace-pre-wrap', className)}>{content}</span>
  )

  if (plain) return plainEl
  if (!MarkdownRenderer) return plainEl

  return <MarkdownRenderer content={content} className={className} plain={false} />
}
