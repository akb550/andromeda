'use client'

import ReactMarkdown from 'react-markdown'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { cn } from '@/lib/utils'

interface AIMessageContentProps {
  content: string
  className?: string
  /** Use plain text only (e.g. for user messages). No markdown/math. */
  plain?: boolean
}

const markdownClasses = 'text-sm [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-4 [&_ol]:my-2 [&_li]:my-0.5 [&_strong]:font-semibold [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:bg-muted [&_code]:text-sm [&_code]:font-mono [&_.katex]:text-inherit'

export function AIMessageContent({ content, className, plain }: AIMessageContentProps) {
  if (plain) {
    return <span className={cn('whitespace-pre-wrap', className)}>{content}</span>
  }

  return (
    <div className={cn(markdownClasses, className)}>
      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
        {content}
      </ReactMarkdown>
    </div>
  )
}
