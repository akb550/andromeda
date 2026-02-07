'use client'

import ReactMarkdown from 'react-markdown'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { cn } from '@/lib/utils'

interface LaTeXRendererProps {
  content: string
  className?: string
}

/** Renders text with LaTeX support (e.g. $...$ and $$...$$). */
export function LaTeXRenderer({ content, className }: LaTeXRendererProps) {
  return (
    <div
      className={cn(
        'text-sm [&_p]:mb-1 [&_p:last-child]:mb-0 [&_.katex]:text-inherit',
        className
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
        {content}
      </ReactMarkdown>
    </div>
  )
}
