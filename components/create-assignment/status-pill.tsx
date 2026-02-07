'use client'

import { cn } from '@/lib/utils'
import type { QuestionStatus } from '@/lib/create-assignment-mock'

const pillStyles: Record<QuestionStatus, string> = {
  OK: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Needs Key': 'bg-amber-100 text-amber-800 border-amber-200',
  'AI Suggested': 'bg-blue-100 text-blue-800 border-blue-200',
  'Needs Review': 'bg-orange-100 text-orange-800 border-orange-200',
  'Teacher-Graded': 'bg-stone-100 text-stone-700 border-stone-200',
}

interface StatusPillProps {
  status: QuestionStatus
  className?: string
}

export function StatusPill({ status, className }: StatusPillProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
        pillStyles[status],
        className
      )}
    >
      {status}
    </span>
  )
}
